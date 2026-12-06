import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { adminAuth } from '../../config/firebase';
import { hasPermission, isRole, type Permission } from '../../config/permissions';
import { audit } from '../../lib/audit';
import { forbidden, unauthorized } from '../../lib/errors';
import { authenticate } from '../../middleware/authenticate';
import { requirePermission } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import * as orderMap from './order-map.service';
import * as pieceMap from './piece-map.service';
import { asyncHandler } from '../../lib/asyncHandler';
import { ok } from '../../lib/response';
import * as map from './map.service';

const router = Router();

/** Public data for the interactive global map on the team/brand page. */
router.get(
  '/regions',
  asyncHandler(async (_req, res) => {
    res.set('Cache-Control', 'public, max-age=60');
    const { regions, total } = await map.getRegions();
    ok(res, regions, { total });
  }),
);

// Keep the legacy authenticity /regions endpoint unchanged.
router.get(['/orders/regions', '/orders/countries'], asyncHandler(async (_req, res) => {
  const { data, meta } = await orderMap.getOrderRegions();
  res.set('Cache-Control', 'public, max-age=60');
  ok(res, data, meta);
}));

const privateResponse: RequestHandler = (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  res.set('Pragma', 'no-cache');
  res.vary('Authorization');
  next();
};
// Existing middleware checks the token role. Recheck revocation, disabled accounts and
// CURRENT custom claims before any precise data query, even with an older staff token.
const currentPermission = (permission: Permission) => asyncHandler(async (req, _res, next) => {
  let current;
  try {
    const token = req.headers.authorization!.slice(7).trim();
    const decoded = await adminAuth.verifyIdToken(token, true);
    current = await adminAuth.getUser(decoded.uid);
  } catch { throw unauthorized('Invalid, revoked or expired token', 'INVALID_TOKEN'); }
  const role = current.customClaims?.role;
  if (current.disabled || !isRole(role) || role === 'customer' || !hasPermission(role, permission)) throw forbidden('Current role does not allow map access', 'INSUFFICIENT_PERMISSION');
  next();
});
const documentId = z.string().min(1).max(1500).refine(value => !value.includes('/') && value !== '.' && value !== '..');
const pointsQuery = z.object({ limit: z.coerce.number().int().min(1).max(250).default(250), cursor: documentId.optional() }).strict();
router.get('/orders/points', privateResponse, authenticate, requirePermission('orders:read'), currentPermission('orders:read'), validate({ query: pointsQuery }), asyncHandler(async (req, res) => {
  const q = req.query as unknown as z.infer<typeof pointsQuery>;
  const { data, meta } = await orderMap.getOrderPoints(q.limit, q.cursor);
  audit(req.user, 'order-map.read', 'order-map', 'staff', { returned: data.length });
  ok(res, data, meta);
}));

// Trusted staff can enter independently verified coordinates; no customer writes.
router.put('/orders/points/:id', privateResponse, authenticate, requirePermission('orders:write'), currentPermission('orders:write'), validate({
  params: z.object({ id: documentId }),
  body: z.object({ latitude: z.number().finite().min(-90).max(90), longitude: z.number().finite().min(-180).max(180) }).strict(),
}), asyncHandler(async (req, res) => {
  await orderMap.setVerifiedPoint(req.params.id, req.body);
  audit(req.user, 'order-map.verify', 'order', req.params.id);
  ok(res, { saved: true });
}));

// Staff-only authenticity map. Anonymous geographic claim counters stay anonymous.
router.get('/pieces/summary', privateResponse, authenticate, requirePermission('authenticity:manage'), currentPermission('authenticity:manage'), asyncHandler(async (req, res) => {
  const data = await pieceMap.getPieceSummary();
  audit(req.user, 'piece-map.read', 'piece-map', 'summary');
  ok(res, data);
}));
const pieceQuery = pointsQuery.extend({ status: z.enum(['claimed', 'unclaimed']).default('unclaimed') });
router.get('/pieces/codes', privateResponse, authenticate, requirePermission('authenticity:manage'), currentPermission('authenticity:manage'), validate({ query: pieceQuery }), asyncHandler(async (req, res) => {
  const q = req.query as unknown as z.infer<typeof pieceQuery>;
  const { data, meta } = await pieceMap.listPieceCodes(q.status, q.limit, q.cursor);
  audit(req.user, 'piece-map.read', 'piece-map', q.status, { returned: data.length });
  ok(res, data, meta);
}));
router.put('/pieces/codes/:id/assignment', privateResponse, authenticate, requirePermission('authenticity:manage'), currentPermission('authenticity:manage'), requirePermission('orders:read'), currentPermission('orders:read'), validate({
  params: z.object({ id: documentId }), body: z.object({ orderId: documentId }).strict(),
}), asyncHandler(async (req, res) => {
  await pieceMap.assignCodeToOrder(req.params.id, req.body.orderId);
  audit(req.user, 'piece-map.assign', 'authenticityCode', req.params.id, { orderId: req.body.orderId });
  ok(res, { assigned: true });
}));

export default router;
