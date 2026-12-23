import type { Request } from 'express';
import { adminAuth } from '../config/firebase';
import { isRole } from '../config/permissions';
import { asyncHandler } from '../lib/asyncHandler';
import { unauthorized } from '../lib/errors';
import type { AuthUser } from '../types/express';

async function resolveUser(req: Request): Promise<AuthUser | null> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    // Always resolve the current role, including newly promoted users with old tokens.
    const current = await adminAuth.getUser(decoded.uid);
    if (current.disabled || (current.tokensValidAfterTime && decoded.auth_time * 1000 < Date.parse(current.tokensValidAfterTime))) throw unauthorized('Session revoked', 'INVALID_TOKEN');
    return {
      uid: decoded.uid,
      email: decoded.email ?? null,
      name: (decoded.name as string | undefined) ?? null,
      emailVerified: decoded.email_verified === true,
      role: isRole(current.customClaims?.role) ? current.customClaims!.role : 'customer',
    };
  } catch {
    throw unauthorized('Invalid or expired token', 'INVALID_TOKEN');
  }
}

/** Requires a valid Firebase ID token (`Authorization: Bearer <token>`). */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const user = await resolveUser(req);
  if (!user) throw unauthorized();
  req.user = user;
  _res.set('Cache-Control', 'private, no-store');
  next();
});

/** Attaches `req.user` when a token is present, otherwise continues anonymously. */
export const optionalAuth = asyncHandler(async (req, _res, next) => {
  const user = await resolveUser(req);
  if (user) { req.user = user; _res.set('Cache-Control', 'private, no-store'); }
  _res.vary('Authorization');
  next();
});
