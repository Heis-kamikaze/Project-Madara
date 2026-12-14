import { db, FieldValue } from '../../config/firebase';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { paginate } from '../../lib/firestore';
import type { AuthenticityCode, Order } from '../../types/models';
import { normalizeCountry } from './order-map-data';
import { getRegions } from './map.service';

const codes = db.collection('authenticityCodes');
const orders = db.collection('orders');
const isAssignableOrder = (order: Order | undefined) => !!order && order.paymentStatus === 'paid' && ['paid', 'processing', 'shipped', 'delivered'].includes(order.status);
type PieceCode = AuthenticityCode & { orderId?: string | null };

/** Claim location sharing was deliberately anonymous. Never reconstruct a claim location from an owner ID. */
export async function getPieceSummary() {
  const [confirmed, unconfirmed, map] = await Promise.all([
    codes.where('status', '==', 'claimed').count().get(),
    codes.where('status', '==', 'unclaimed').count().get(),
    getRegions(),
  ]);
  const counts = new Map<string, number>();
  for (const region of map.regions) {
    const country = normalizeCountry(region.country);
    if (country && Number.isSafeInteger(region.count) && region.count > 0) counts.set(country, (counts.get(country) ?? 0) + region.count);
  }
  return { confirmed: confirmed.data().count, unconfirmed: unconfirmed.data().count, regions: Array.from(counts, ([country, count]) => ({ country, count })) };
}

export async function listPieceCodes(status: 'claimed' | 'unclaimed', limit: number, cursor?: string) {
  const page = await paginate<PieceCode>(codes.where('status', '==', status).orderBy('createdAt', 'desc'), codes, limit, cursor);
  return {
    data: page.items.map((c) => ({ id: c.id, title: c.title, productId: c.productId ?? null, status: c.status, claimedAt: c.claimedAt ?? null,
      // Confirmed registry entries never carry recipient IDs or links to anonymous geographic counts.
      ownerUid: c.status === 'unclaimed' ? c.ownerUid ?? null : null,
      orderId: c.status === 'unclaimed' ? c.orderId ?? null : null,
    })),
    meta: { nextCursor: page.nextCursor },
  };
}

/** Bind the specific QR printed on a physical piece to its actual order during packing.
 * Never infer a match between historical codes and an order based only on a shared product ID.
 */
export async function assignCodeToOrder(code: string, orderId: string) {
  const codeRef = codes.doc(code);
  const orderRef = orders.doc(orderId);
  await db.runTransaction(async (tx) => {
    const [codeSnap, orderSnap] = await Promise.all([tx.get(codeRef), tx.get(orderRef)]);
    if (!codeSnap.exists) throw notFound('QR code not found');
    if (!orderSnap.exists) throw notFound('Order not found');
    const c = codeSnap.data() as PieceCode;
    const order = orderSnap.data() as Order;
    if (c.status !== 'unclaimed' || !c.productId || c.closetItemId) throw conflict('Only unclaimed standard-piece codes can be assigned');
    if (!isAssignableOrder(order)) throw badRequest('Select an eligible paid order');
    if (!order.userId || order.userId.includes('/')) throw badRequest('Order has no valid customer');
    if (c.ownerUid || c.orderId) {
      if (c.ownerUid === order.userId && c.orderId === orderId) return; // idempotent retry
      throw conflict('This code is already reserved');
    }
    const quantity = order.items.filter((item) => item.productId === c.productId).reduce((sum, item) => sum + item.quantity, 0);
    if (!Number.isSafeInteger(quantity) || quantity < 1) throw badRequest('This piece is not in the selected order');
    const [user, assigned] = await Promise.all([
      tx.get(db.collection('users').doc(order.userId)),
      tx.get(codes.where('orderId', '==', orderId)),
    ]);
    if (!user.exists) throw notFound('Order customer not found');
    if (assigned.docs.filter((doc) => doc.data().productId === c.productId).length >= quantity) throw conflict('All purchased units of this piece already have a QR code assigned');
    tx.update(codeRef, { ownerUid: order.userId, orderId, assignedAt: FieldValue.serverTimestamp() });
  });
}

/** A reminder draft can become stale while open: recheck the recipient and claim status on send. */
export async function assertReminderRecipient(code: string, uid: string) {
  const snap = await codes.doc(code).get();
  const piece = snap.data() as PieceCode | undefined;
  if (!piece || piece.status !== 'unclaimed' || !piece.ownerUid || piece.ownerUid !== uid) throw conflict('This piece is no longer unconfirmed for this recipient. Refresh the piece map.');
  if (piece.orderId) {
    const order = (await orders.doc(piece.orderId).get()).data() as Order | undefined;
    if (!isAssignableOrder(order) || order?.userId !== uid) throw conflict('The associated order is no longer eligible for an authenticity reminder.');
  }
}
