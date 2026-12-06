
import { env } from '../config/env';

export interface FirebaseFailure {
  status: number;
  code: string;
  hint: string;
}

interface FirebaseErrorLike {
  code?: unknown;
  message?: string;
  details?: unknown;
  cause?: unknown;
}

const GRPC_CODES: Record<string, number> = {
  'not-found': 5,
  'permission-denied': 7,
  'resource-exhausted': 8,
  'failed-precondition': 9,
  'deadline-exceeded': 4,
  'unavailable': 14,
  'unauthenticated': 16,
};

function normalizeCode(code: unknown): number | null {
  if (typeof code === 'number') return code;

  if (typeof code === 'string') {
    if (/^\d+$/.test(code)) return Number(code);
    const normalized = code
      .toLowerCase()
      .replace(/^firestore\//, '')
      .replace(/_/g, '-');

    return GRPC_CODES[normalized] ?? null;
  }

  return null;
}

export function describeFirebaseError(
  err: unknown,
): FirebaseFailure | null {
  const visited = new Set<unknown>();
  let current = err;

  // Inspect original and wrapped errors.
  while (
    current &&
    typeof current === 'object' &&
    !visited.has(current)
  ) {
    visited.add(current);

    const error = current as FirebaseErrorLike;
    const failure = classifyFirebaseError(error);

    if (failure) return failure;

    current = error.cause;
  }

  return null;
}

function classifyFirebaseError(
  err: FirebaseErrorLike,
): FirebaseFailure | null {
  const code = normalizeCode(err.code);

  if (code === null) return null;

  const message = [
    err.message ?? '',
    typeof err.details === 'string' ? err.details : '',
  ].join(' ');

  switch (code) {
    case 5: {
      // NOT_FOUND can also mean a missing document.
      if (!/database.*(?:not found|does not exist)/i.test(message)) {
        return null;
      }

      return {
        status: 503,
        code: 'DATABASE_NOT_FOUND',
        hint:
          `Firestore database was not found in project ` +
          `"${env.FIREBASE_PROJECT_ID}". ` +
          'Verify the database ID, project configuration, ' +
          'and service account.',
      };
    }

    case 7:
      return {
        status: 503,
        code: 'DATABASE_PERMISSION_DENIED',
        hint:
          `Firestore denied access to project ` +
          `"${env.FIREBASE_PROJECT_ID}". ` +
          'Verify service-account IAM permissions and ' +
          'Cloud Firestore API configuration.',
      };

    case 8:
      return {
        status: 503,
        code: 'DATABASE_RESOURCE_EXHAUSTED',
        hint:
          'Firestore resource limits or quotas were exceeded. ' +
          'Review usage, billing, and request volume.',
      };

    case 16:
      return {
        status: 503,
        code: 'DATABASE_UNAUTHENTICATED',
        hint:
          'Google rejected the database credentials. ' +
          'Verify service-account credentials and system clock.',
      };

    case 14:
    case 4:
      return {
        status: 503,
        code: 'DATABASE_UNREACHABLE',
        hint:
          'Firestore is unavailable or the request timed out. ' +
          'Check connectivity, DNS, and service availability.',
      };

    case 9: {
      // FAILED_PRECONDITION does not always indicate an index.
      const isIndexError =
        /requires? an index|index is missing|missing.*index|index.*building|index.*not.*ready|index.*cannot be used|create_composite=|create_field=/i
          .test(message);

      if (!isIndexError) return null;

      const link = message.match(
        /https:\/\/console\.firebase\.google\.com\/[^\s"'<>]+/i,
      )?.[0];

      const isBuilding =
        /currently building|index.*building|index.*not.*ready|cannot be used yet/i
          .test(message);

      if (isBuilding) {
        return {
          status: 503,
          code: 'INDEX_BUILDING',
          hint:
            'A required Firestore index is still building. ' +
            'Wait until the index becomes enabled.' +
            (link ? ` Console: ${link}` : '') +
            ` Original error: ${message}`,
        };
      }

      return {
        status: 503,
        code: 'INDEX_REQUIRED',
        hint:
          'A required Firestore index is missing. ' +
          'Update firestore.indexes.json and deploy using: ' +
          `firebase deploy --only firestore:indexes ` +
          `--project ${env.FIREBASE_PROJECT_ID}.` +
          (link ? ` Create index: ${link}` : '') +
          ` Original error: ${message}`,
      };
    }

    default:
      return null;
  }
}
