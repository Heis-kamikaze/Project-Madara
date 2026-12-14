
import type {
  ErrorRequestHandler,
  RequestHandler,
} from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { AppError } from '../lib/errors';
import { describeFirebaseError } from '../lib/firebaseErrors';
import { logger } from '../lib/logger';

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: `No route for ${req.method} ${req.path}`,
    },
  });
};

// Throttle infrastructure error logs independently by cause.
const lastLogged = new Map<string, number>();
const LOG_INTERVAL_MS = 60_000;
const MAX_LOG_KEYS = 1000;

function logInfrastructureFailure(
  code: string,
  hint: string,
  route: string,
) {
  const key = `${code}:${hint}`;
  const now = Date.now();
  const previous = lastLogged.get(key);

  if (
    previous !== undefined &&
    now - previous < LOG_INTERVAL_MS
  ) {
    return;
  }

  // Prevent unbounded memory growth.
  if (lastLogged.size >= MAX_LOG_KEYS) {
    for (const [key, timestamp] of lastLogged) {
      if (now - timestamp >= LOG_INTERVAL_MS) {
        lastLogged.delete(key);
      }
    }

    if (lastLogged.size >= MAX_LOG_KEYS) {
      lastLogged.clear();
    }
  }

  lastLogged.set(key, now);

  logger.error(`[${code}] ${hint}`, {
    route,
  });
}

export const errorHandler: ErrorRequestHandler = (
  err,
  req,
  res,
  next,
) => {
  // Delegate if the response has already started.
  if (res.headersSent) {
    return next(err);
  }

  // 1. Request validation errors.
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'The request contains invalid data',
        details: err.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      },
    });
  }

  // 2. Firebase infrastructure errors.
  // describeFirebaseError already handles nested causes.
  const firebase = describeFirebaseError(err);

  if (firebase) {
    const route =
      `${req.method} ${req.baseUrl}${req.route?.path ?? req.path}`;

    logInfrastructureFailure(
      firebase.code,
      firebase.hint,
      route,
    );

    const isIndexError =
      firebase.code === 'INDEX_REQUIRED' ||
      firebase.code === 'INDEX_BUILDING';

    return res.status(firebase.status).json({
      error: {
        code: firebase.code,
        message: isIndexError
          ? 'This feature is temporarily unavailable.'
          : 'The service is temporarily unavailable. Please try again shortly.',
      },
    });
  }

  // 3. Application-specific errors.
  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
    });
  }

  // 4. File upload errors.
  if (err instanceof multer.MulterError) {
    const tooBig = err.code === 'LIMIT_FILE_SIZE';

    return res.status(tooBig ? 413 : 400).json({
      error: {
        code: tooBig ? 'FILE_TOO_LARGE' : 'UPLOAD_ERROR',
        message: tooBig
          ? `File exceeds ${env.MAX_UPLOAD_MB} MB`
          : err.message,
      },
    });
  }

  // 5. Invalid JSON request body.
  if (
    err &&
    typeof err === 'object' &&
    err.type === 'entity.parse.failed'
  ) {
    return res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Request body is not valid JSON',
      },
    });
  }

  // 6. Unexpected errors.
  logger.error('Unhandled error', err);

  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: env.IS_PRODUCTION
        ? 'Something went wrong'
        : String(err?.message ?? err),
    },
  });
};
