import type { Transaction } from "firebase-admin/firestore";
import { createHash } from 'crypto';
import { FieldValue, Timestamp, db } from '../../config/firebase';
import { env } from '../../config/env';
import { conflict, forbidden, notFound } from '../../lib/errors';
import { paginate, snapToObject } from '../../lib/firestore';
import { logger } from '../../lib/logger';
import { orderNumber } from '../../lib/ids';
import type { AuthUser } from '../../types/express';
import type { Address, Collection, Order, OrderItem, OrderStatus, Product } from '../../types/models';
import { can } from '../../middleware/authorize';
import * as collectionsService from '../collections/collections.service';
import { auditInTransaction } from "../../lib/audit";
import * as inbox from '../inbox/inbox.service';

const orders = db.collection('orders');
const products = db.collection('products');
const collections = db.collection('collections');

export interface CreateOrderInput {
  requestId?: string;
  items: { productId: string; quantity: number; size?: string; expectedUnitPriceNgn?: number }[];
  shippingAddress: Address;
  notes?: string;
}

function quantities(items: Pick<OrderItem, 'productId' | 'quantity'>[]): Map<string, number> {
  const map = new Map<string, number>();
  items.forEach((i) => map.set(i.productId, (map.get(i.productId) ?? 0) + i.quantity));
  return map;
}

function available(p: Product): number { return p.stock - (p.reservedStock ?? 0); }

async function releaseReservation(tx: Transaction, order: Order): Promise<void> {
  if (!order.reservationActive) return;
  const qty = quantities(order.items);
  const snaps = await tx.getAll(...[...qty.keys()].map(id => products.doc(id)));
  for (const snap of snaps) {
    if (!snap.exists || (snap.data()?.reservedStock ?? 0) < qty.get(snap.id)!) throw conflict('Inventory reservation is inconsistent; contact support.', 'RESERVATION_INCONSISTENT');
  }
  for (const snap of snaps) tx.update(snap.ref, { reservedStock: snap.data()!.reservedStock - qty.get(snap.id)!, updatedAt: FieldValue.serverTimestamp() });
}

/**
 * Creates an order in `pending_payment`. Prices, names and availability are always
 * read from the database — the client only says WHICH pieces and HOW MANY.
 * Available stock is reserved atomically; physical stock is deducted on payment.
 */
export async function createOrder(user: AuthUser, input: CreateOrderInput): Promise<Order> {
  const { requestId, ...body } = input;
  const ref = requestId ? orders.doc(createHash('sha256').update(`${user.uid}:${requestId}`).digest('hex')) : orders.doc();
  const fingerprint = createHash('sha256').update(JSON.stringify(body)).digest('hex');
  await db.runTransaction(async (tx) => {
    const existing = await tx.get(ref);
    if (existing.exists) {
      if (existing.data()?.requestFingerprint !== fingerprint) throw conflict('Order request was already used for different details', 'IDEMPOTENCY_CONFLICT');
      return;
    }
    const holdGuard = db.collection('reservationGuards').doc(user.uid);
    await tx.get(holdGuard);
    const pending = await tx.get(orders.where('userId', '==', user.uid).where('status', '==', 'pending_payment').limit(3));
    if (pending.docs.length >= 3) throw conflict('You have three unpaid orders. Pay or cancel an existing order before placing another.', 'TOO_MANY_UNPAID_ORDERS');
    const qty = quantities(input.items);
    const productIds = [...qty.keys()];

    const productSnaps = await tx.getAll(...productIds.map((id) => products.doc(id)));
    const productById = new Map<string, Product>();
    productSnaps.forEach((s) => {
      if (s.exists) productById.set(s.id, snapToObject<Product>(s));
    });
    const missing = productIds.filter((id) => !productById.has(id));
    if (missing.length) throw notFound(`Piece not found: ${missing.join(', ')}`, 'PRODUCT_NOT_FOUND');

    const collectionIds = [...new Set([...productById.values()].map((p) => p.collectionId).filter((x): x is string => !!x))];
    const collectionById = new Map<string, Collection>();
    if (collectionIds.length) {
      const snaps = await tx.getAll(...collectionIds.map((id) => collections.doc(id)));
      snaps.forEach((s) => {
        if (s.exists) collectionById.set(s.id, snapToObject<Collection>(s));
      });
    }

    for (const [productId, wanted] of qty) {
      const p = productById.get(productId)!;
      if (p.deletedAt || p.status === 'draft') throw notFound(`Piece not found: ${productId}`, 'PRODUCT_NOT_FOUND');

      if (p.collectionId) {
        const c = collectionById.get(p.collectionId);
        if (!c || c.deletedAt || c.status === 'draft') throw notFound(`Piece not found: ${productId}`, 'PRODUCT_NOT_FOUND');
        if (!collectionsService.isOrderable(c)) {
          if (c.status === 'active' && collectionsService.availabilityOf(c) === 'upcoming') {
            throw conflict(`"${c.title}" is not open for orders yet.`, 'COLLECTION_NOT_LIVE', { collectionId: c.id });
          }
          throw conflict(
            `"${c.title}" has been archived and can no longer be ordered. Use the help button if you need assistance.`,
            'COLLECTION_ARCHIVED',
            { collectionId: c.id, showHelp: true },
          );
        }
      }

      if (p.status === 'sold_out' || p.stock <= 0) throw conflict(`"${p.title}" is sold out.`, 'SOLD_OUT', { productId });
      if (p.status !== 'active') throw conflict(`"${p.title}" is not available.`, 'PRODUCT_UNAVAILABLE', { productId });
      if (wanted > available(p)) {
        throw conflict(`Only ${available(p)} of "${p.title}" left.`, 'INSUFFICIENT_STOCK', { productId, available: available(p) });
      }
    }

    const items: OrderItem[] = input.items.map((line) => {
      const p = productById.get(line.productId)!;
      if (line.expectedUnitPriceNgn !== undefined && line.expectedUnitPriceNgn !== p.priceNgn) throw conflict(`The price of "${p.title}" changed. Refresh your bag before placing the order.`, 'PRICE_CHANGED', { productId: p.id, priceNgn: p.priceNgn });
      if (p.sizes.length > 0) {
        if (!line.size || !p.sizes.includes(line.size)) {
          throw conflict(`Choose a size for "${p.title}": ${p.sizes.join(', ')}`, 'SIZE_REQUIRED', { productId: p.id, sizes: p.sizes });
        }
      } else if (line.size) {
        throw conflict(`"${p.title}" does not come in sizes`, 'SIZE_NOT_APPLICABLE', { productId: p.id });
      }
      return {
        productId: p.id,
        collectionId: p.collectionId,
        title: p.title,
        imageUrl: p.imageUrls[0] ?? null,
        size: line.size ?? null,
        quantity: line.quantity,
        unitPriceNgn: p.priceNgn,
      };
    });

    const subtotalNgn = items.reduce((sum, i) => sum + i.unitPriceNgn * i.quantity, 0);
    const shippingFeeNgn = env.SHIPPING_FLAT_FEE_NGN;

    const newOrder = {
      requestFingerprint: fingerprint,
      orderNumber: orderNumber(),
      userId: user.uid,
      userEmail: user.email,
      items,
      subtotalNgn,
      shippingFeeNgn,
      totalNgn: subtotalNgn + shippingFeeNgn,
      currency: 'NGN',
      shippingAddress: input.shippingAddress,
      notes: input.notes ?? null,
      status: 'pending_payment',
      paymentStatus: 'unpaid',
      paymentReference: null,
      stockDeducted: false,
      paidAt: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };
    for (const [id, wanted] of qty) tx.update(products.doc(id), { reservedStock: (productById.get(id)!.reservedStock ?? 0) + wanted, updatedAt: FieldValue.serverTimestamp() });
    tx.set(holdGuard, { updatedAt: FieldValue.serverTimestamp() });
    tx.set(ref, { ...newOrder, reservationActive: true, reservationExpiresAt: Date.now() + (env.RESERVATION_MINUTES ?? 30) * 60000,
      productIds, collectionIds });
  });
  return snapToObject<Order>(await ref.get());
}

export async function getRaw(id: string): Promise<Order> {
  const snap = await orders.doc(id).get();
  if (!snap.exists) throw notFound('Order not found');
  return snapToObject<Order>(snap);
}

/** Customers see only their own orders; staff with `orders:read` see all. Others get a 404. */
export async function getForUser(id: string, user: AuthUser): Promise<Order> {
  const order = await getRaw(id);
  if (order.userId !== user.uid && !can(user, 'orders:read')) throw notFound('Order not found');
  return order;
}

export async function findByReference(reference: string): Promise<Order | null> {
  const current = await orders.where('paymentReference', '==', reference).limit(1).get();
  if (!current.empty) return snapToObject<Order>(current.docs[0]);
  const previous = await orders.where('paymentReferences', 'array-contains', reference).limit(1).get();
  return previous.empty ? null : snapToObject<Order>(previous.docs[0]);
}

/** Reserve one checkout atomically before contacting Paystack. */
export async function claimPayment(id: string, expectedReference: string | null, reference: string): Promise<void> {
  const ref = orders.doc(id);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw notFound('Order not found');
    const order = snapToObject<Order>(snap);
    if (order.status !== 'pending_payment' || order.paymentStatus !== 'unpaid' || order.paymentReference !== expectedReference) {
      throw conflict('The payment state changed. Refresh the order before trying again.', 'PAYMENT_STATE_CHANGED');
    }
    if (!order.reservationActive) {
      // Legacy pending orders must reserve before receiving a new checkout URL.
      const qty = quantities(order.items);
      const snaps = await tx.getAll(...[...qty.keys()].map(pid => products.doc(pid)));
      for (const snap of snaps) {
        const p = snapToObject<Product>(snap);
        if (!snap.exists || p.deletedAt || p.status !== 'active' || available(p) < qty.get(snap.id)!) throw conflict('Stock is no longer available. Create a new order.', 'INSUFFICIENT_STOCK');
      }
      const parentIds = [...new Set(snaps.map(s => s.data()?.collectionId).filter((x): x is string => !!x))];
      const parents = parentIds.length ? await tx.getAll(...parentIds.map(cid => collections.doc(cid))) : [];
      if (parents.some(s => !s.exists || !collectionsService.isOrderable(snapToObject<Collection>(s)))) throw conflict('Collection is no longer available.', 'COLLECTION_ARCHIVED');
      for (const snap of snaps) tx.update(snap.ref, { reservedStock: (snap.data()?.reservedStock ?? 0) + qty.get(snap.id)! });
      tx.update(ref, { reservationActive: true, reservationExpiresAt: Date.now() + (env.RESERVATION_MINUTES ?? 30) * 60000 });
    } else if ((order.reservationExpiresAt ?? 0) <= Date.now()) {
      throw conflict('Your reservation expired. Cancel this order and create a new one.', 'RESERVATION_EXPIRED');
    }
    const history = [reference, ...(expectedReference ? [expectedReference] : [])];
    tx.update(ref, { paymentReference: reference, paymentReferences: FieldValue.arrayUnion(...history),
      paymentProviderStatus: 'initializing', paymentAuthorizationUrl: null, paymentAccessCode: null,
      paymentInitStartedAt: Date.now(), updatedAt: FieldValue.serverTimestamp() });
  });
}

export async function finishPaymentInitialization(id: string, reference: string, url: string, accessCode: string): Promise<void> {
  const ref = orders.doc(id);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const order = snapToObject<Order>(snap);
    if (order.paymentReference !== reference || order.status !== 'pending_payment' || order.paymentStatus !== 'unpaid') {
      throw conflict('The order changed. Refresh it before paying.', 'PAYMENT_STATE_CHANGED');
    }
    tx.update(ref, { paymentAuthorizationUrl: url, paymentAccessCode: accessCode, paymentInitStartedAt: null,
      paymentProviderStatus: 'ongoing', updatedAt: FieldValue.serverTimestamp() });
  });
}

/** Only release an initialization whose checkout URL was never made available. */
export async function releasePaymentInitialization(id: string, reference: string): Promise<void> {
  const ref = orders.doc(id);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const order = snapToObject<Order>(snap);
    if (order.paymentReference === reference && order.paymentInitStartedAt && !order.paymentAuthorizationUrl && order.paymentStatus === 'unpaid') {
      tx.update(ref, { paymentReference: null, paymentInitStartedAt: null, paymentProviderStatus: null, updatedAt: FieldValue.serverTimestamp() });
    }
  });
}

export async function recordPaymentStatus(id: string, reference: string, status: string): Promise<Order> {
  const ref = orders.doc(id);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const order = snapToObject<Order>(snap);
    if (order.paymentReference === reference && order.paymentStatus === 'unpaid' && !order.paymentInitStartedAt && order.paymentProviderStatus !== status) {
      tx.update(ref, { paymentProviderStatus: status, updatedAt: FieldValue.serverTimestamp() });
    }
  });
  return getRaw(id);
}

export function listMine(uid: string, limit: number, cursor?: string) {
  return paginate<Order>(orders.where('userId', '==', uid).orderBy('createdAt', 'desc'), orders, limit, cursor);
}

export function listAll(opts: { status?: OrderStatus; limit: number; cursor?: string }) {
  const base = opts.status ? orders.where('status', '==', opts.status) : orders;
  return paginate<Order>(base.orderBy('createdAt', 'desc'), orders, opts.limit, opts.cursor);
}

export async function cancelOwn(id: string, user: AuthUser): Promise<Order> {
  const ref = orders.doc(id);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw notFound('Order not found');
    const order = snapToObject<Order>(snap);
    if (order.userId !== user.uid) throw forbidden('This is not your order');
    if (order.status !== 'pending_payment' || order.paymentStatus !== 'unpaid') {
      throw conflict('Only unpaid orders can be cancelled here. Please contact support.', 'INVALID_STATE');
    }
    if (order.paymentReference && !['failed', 'abandoned'].includes(order.paymentProviderStatus ?? '')) {
      throw conflict('Check the payment status before cancelling this order.', 'PAYMENT_IN_PROGRESS');
    }
    await releaseReservation(tx, order);
    tx.update(ref, { reservationActive: false, status: 'cancelled', cancelReason: 'customer', updatedAt: FieldValue.serverTimestamp() });
  });
  return getRaw(id);
}

// ── Payment confirmation ──────────────────────────────────────────────

export type PaidOutcome = 'paid' | 'already_paid' | 'needs_attention';

/**
 * Idempotent. Called by the Paystack webhook AND by the verify endpoint, so it can run
 * twice for the same payment. Inside one transaction it checks the amount, re-checks
 * stock and deducts it. If anything does not add up the order is flagged
 * `needs_attention` (money received, order not fulfilable) for a human to resolve/refund.
 */
export async function markPaid(
  orderId: string,
  payment: { reference: string; amountKobo: number; currency: string },
): Promise<{ outcome: PaidOutcome; order: Order }> {
  const orderRef = orders.doc(orderId);

  const outcome = await db.runTransaction(async (tx): Promise<{ outcome: PaidOutcome; reason?: string }> => {
    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists) throw notFound('Order not found');
    const order = snapToObject<Order>(orderSnap);

    if (order.paymentReference !== payment.reference && !order.paymentReferences?.includes(payment.reference)) {
      throw conflict('Payment reference does not belong to the order', 'PAYMENT_REFERENCE_MISMATCH');
    }
    if (order.paymentStatus === 'paid' || order.paymentStatus === 'refunded') {
      if (order.paymentReference !== payment.reference) {
        tx.update(orderRef, { duplicatePaymentReferences: FieldValue.arrayUnion(payment.reference), updatedAt: FieldValue.serverTimestamp() });
        logger.warn(`Additional successful payment for ${order.orderNumber}; manual reconciliation required`);
      }
      return { outcome: order.status === 'needs_attention' ? 'needs_attention' : 'already_paid' };
    }

    const qty = quantities(order.items);
    const productRefs = [...qty.keys()].map((id) => products.doc(id));
    const productSnaps = productRefs.length ? await tx.getAll(...productRefs) : [];

    let problem: string | null = null;
    if (order.status === 'cancelled') problem = 'order_was_cancelled';
    else if (payment.currency !== 'NGN' || payment.amountKobo !== order.totalNgn * 100) problem = 'amount_mismatch';
    else {
      for (const s of productSnaps) {
        const wanted = qty.get(s.id) ?? 0;
        const p = s.exists ? snapToObject<Product>(s) : null;
        if (!p || p.deletedAt || (order.reservationActive ? p.stock < wanted || (p.reservedStock ?? 0) < wanted : available(p) < wanted) || (p.status !== 'active' && p.status !== 'sold_out' && p.status !== 'archived')) {
          problem = 'stock_conflict';
          break;
        }
      }
    }

    const base = {
      paymentStatus: 'paid',
      paymentProviderStatus: 'success',
      paymentInitStartedAt: null,
      paymentReference: payment.reference,
      paidAmountKobo: payment.amountKobo,
      paidCurrency: payment.currency,
      paidAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    if (problem) {
      // Release only this order's reservation; never borrow stock reserved for other buyers.
      if (order.reservationActive) {
        for (const s of productSnaps) {
          if (!s.exists || (s.data()?.reservedStock ?? 0) < qty.get(s.id)!) continue;
          tx.update(s.ref, { reservedStock: s.data()!.reservedStock - qty.get(s.id)! });
        }
      }
      inbox.enqueueMessage(tx, order.userId, { type: 'order', title: `We are reviewing your order — ${order.orderNumber}`, body: 'We received your payment but need to review your order. Contact support if needed.', link: `/account/orders/${order.id}` }, `payment-${order.id}`);
      tx.update(orderRef, { ...base, reservationActive: false, status: 'needs_attention', attentionReason: problem, stockDeducted: false });
      return { outcome: 'needs_attention', reason: problem };
    }

    for (const s of productSnaps) {
      const p = snapToObject<Product>(s);
      const remaining = p.stock - (qty.get(s.id) ?? 0);
      tx.update(s.ref, {
        stock: remaining,
        reservedStock: (p.reservedStock ?? 0) - (order.reservationActive ? qty.get(s.id)! : 0),
        status: remaining === 0 && p.status === 'active' ? 'sold_out' : p.status,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    inbox.enqueueMessage(tx, order.userId, { type: 'order', title: `Payment received — ${order.orderNumber}`, body: 'Thank you! Your payment was successful and your order is confirmed.', link: `/account/orders/${order.id}` }, `payment-${order.id}`);
    tx.update(orderRef, { ...base, reservationActive: false, status: 'paid', stockDeducted: true });
    return { outcome: 'paid' };
  });

  const order = await getRaw(orderId);

  if (outcome.outcome === 'paid') {
    const affected = [...new Set(order.items.map((i) => i.collectionId).filter((x): x is string => !!x))];
    for (const collectionId of affected) {
      try {
        await collectionsService.archiveIfSoldOut(collectionId);
      } catch (err) {
        logger.warn(`Could not run sold-out check for collection ${collectionId}`, err);
      }
    }
  } else if (outcome.outcome === 'needs_attention' && outcome.reason) {
    logger.warn(`Order ${order.orderNumber} needs attention: ${outcome.reason}`);

  }

  return { outcome: outcome.outcome, order };
}

// ── Staff status changes ──────────────────────────────────────────────

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ['cancelled'],
  paid: ['processing', 'refunded'],
  processing: ['shipped', 'refunded'],
  shipped: ['delivered', 'refunded'],
  delivered: ['refunded'],
  needs_attention: ['refunded'],
  cancelled: [],
  refunded: [],
};

const NOTIFY: Partial<Record<OrderStatus, (o: Order) => { title: string; body: string }>> = {
  processing: (o) => ({ title: `Your order is being prepared — ${o.orderNumber}`, body: 'Our makers have started on your order.' }),
  shipped: (o) => ({ title: `Your order has shipped — ${o.orderNumber}`, body: 'Your order is on its way to you.' }),
  delivered: (o) => ({ title: `Delivered — ${o.orderNumber}`, body: 'Your order has been delivered. Scan the QR code in the packaging to add it to your closet.' }),
  cancelled: (o) => ({ title: `Order cancelled — ${o.orderNumber}`, body: 'Your order was cancelled. Contact support if you have any questions.' }),
  refunded: (o) => ({ title: `Order refunded — ${o.orderNumber}`, body: 'Your order has been marked as refunded.' }),
};

export async function updateStatus(id: string, next: OrderStatus, note?: string, actor?: AuthUser): Promise<Order> {
  const ref = orders.doc(id);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw notFound('Order not found');
    const order = snapToObject<Order>(snap);
    if (!TRANSITIONS[order.status].includes(next)) {
      throw conflict(`An order cannot move from "${order.status}" to "${next}"`, 'INVALID_TRANSITION', { allowed: TRANSITIONS[order.status] });
    }

    if (next === 'refunded') throw conflict('Use the provider refund workflow.', 'REFUND_REQUIRED');
    if (order.refundReference) throw conflict('A refund is being reconciled.', 'REFUND_IN_PROGRESS');
    if (next === 'cancelled' && order.paymentReference && !['failed','abandoned'].includes(order.paymentProviderStatus ?? '')) throw conflict('Check the payment status before cancellation.', 'PAYMENT_IN_PROGRESS');
    if (next === 'cancelled') await releaseReservation(tx, order);
    const patch: Record<string, unknown> = { status: next, updatedAt: FieldValue.serverTimestamp() };
    if (next === 'cancelled') patch.reservationActive = false;
    if (note) patch.staffNote = note;
    tx.update(ref, patch);
    auditInTransaction(tx, actor, "order.status", "order", id, { status: next });
    const message = NOTIFY[next]?.(order);
    if (message) inbox.enqueueMessage(tx, order.userId, { type: "order", ...message, link: `/account/orders/${id}` }, `status-${id}-${next}`);
  });

  return getRaw(id);
}

// ── Job ───────────────────────────────────────────────────────────────

/** Cancels orders that were never paid within STALE_ORDER_HOURS. */
export async function cancelStale(): Promise<number> {
  const cutoff = Timestamp.fromDate(new Date(Date.now() - env.STALE_ORDER_HOURS * 3600 * 1000));
  const checkpoint = db.collection('jobState').doc('staleOrders');
  const state = (await checkpoint.get()).data() ?? {};
  const [expired, legacy] = await Promise.all([
    paginate<Order>(orders.where('status', '==', 'pending_payment').where('reservationExpiresAt', '<=', Date.now()).orderBy('reservationExpiresAt'), orders, 30, state.expired || undefined),
    paginate<Order>(orders.where('status', '==', 'pending_payment').where('createdAt', '<', cutoff).orderBy('createdAt', 'desc'), orders, 30, state.legacy || undefined),
  ]);
  const ids = [...new Set([...expired.items, ...legacy.items].map(o => o.id))];
  let cancelled = 0;
  for (const id of ids) {
    const ref = orders.doc(id);
    const changed = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return false;
      const order = snapToObject<Order>(snap);
      if (order.status !== 'pending_payment' || order.paymentStatus !== 'unpaid') return false;
      if (order.paymentReference && !['failed', 'abandoned'].includes(order.paymentProviderStatus ?? '')) return false;
      if (order.reservationActive && (order.reservationExpiresAt ?? 0) > Date.now()) return false;
      await releaseReservation(tx, order);
      tx.update(ref, { reservationActive: false, status: 'cancelled', cancelReason: 'payment_timeout', updatedAt: FieldValue.serverTimestamp() });
      return true;
    });
    if (changed) cancelled++;
  }
  await checkpoint.set({ expired: expired.nextCursor, legacy: legacy.nextCursor });
  return cancelled;
}

/** Freeze order fulfilment while a full refund is outstanding. The reference is stable across retries. */
export async function claimRefund(id: string, actor: AuthUser, restock: boolean, note?: string): Promise<Order> {
  const ref = orders.doc(id);
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw notFound('Order not found');
    const order = snapToObject<Order>(snap);
    if (order.paymentStatus === 'refunded' && order.refundReference) return;
    if (order.paymentStatus !== 'paid' || !order.paymentReference || !order.paidAmountKobo || (order.paidCurrency && order.paidCurrency !== 'NGN') || !['paid','processing','shipped','delivered','needs_attention'].includes(order.status)) throw conflict('Only a recorded paid order can be refunded.', 'INVALID_STATE');
    if (order.refundReference) {
      if (order.refundRestock !== restock) throw conflict('A refund already exists with a different restock choice.', 'REFUND_IN_PROGRESS');
      return;
    }
    const reference = 'aradam-' + createHash('sha256').update(id + ':' + order.paymentReference).digest('hex').slice(0,48);
    tx.update(ref, { refundReference: reference, refundStatus: 'requested', refundRestock: restock, refundNote: note ?? null, refundNextCheckAt: Date.now(), updatedAt: FieldValue.serverTimestamp() });
    auditInTransaction(tx, actor, 'order.refund.request', 'order', id, { restock, reference });
  });
  return getRaw(id);
}

export async function applyRefund(id: string, result: { reference: string; id: number; amount: number; currency: string; status: string }): Promise<Order> {
  const ref = orders.doc(id);
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    const order = snapToObject<Order>(snap);
    if (!snap.exists || !Number.isSafeInteger(result.id) || result.id <= 0 || typeof result.status !== 'string' || order.refundReference !== result.reference || result.amount !== order.paidAmountKobo || result.currency !== 'NGN') throw conflict('Refund does not match the order.', 'REFUND_MISMATCH');
    if (order.paymentStatus === 'refunded') return;
    const patch: Record<string, unknown> = { refundId: result.id, refundStatus: result.status, refundNextCheckAt: Date.now() + 15*60000, updatedAt: FieldValue.serverTimestamp() };
    if (result.status === 'processed') {
      const qty = quantities(order.items);
      const snaps = order.refundRestock && order.stockDeducted ? await tx.getAll(...[...qty.keys()].map(pid => products.doc(pid))) : [];
      const restockIssue = snaps.some(p => !p.exists);
      // Record the confirmed financial outcome even if legacy inventory needs repair.
      for (const p of restockIssue ? [] : snaps) {
        const stock = p.data()!.stock + qty.get(p.id)!;
        tx.update(p.ref, { stock, status: p.data()!.status === 'sold_out' ? 'archived' : p.data()!.status, updatedAt: FieldValue.serverTimestamp() });
      }
      Object.assign(patch, { status: 'refunded', paymentStatus: 'refunded', refundNextCheckAt: null, ...(restockIssue ? { refundRestockIssue: 'Missing inventory record; manual reconciliation required.' } : snaps.length ? { stockDeducted: false } : {}) });
      inbox.enqueueMessage(tx, order.userId, { type: 'order', title: `Refund processed — ${order.orderNumber}`, body: 'The payment provider has processed your refund. Bank settlement may take additional time.', link: `/account/orders/${id}` }, `refund-${id}`);
      auditInTransaction(tx, undefined, 'order.refund.processed', 'order', id, { reference: result.reference, restock: order.refundRestock ?? false, restockIssue });
    }
    tx.update(ref, patch);
  });
  return getRaw(id);
}

export async function dueRefunds(): Promise<Order[]> {
  const snaps = await orders.where('refundNextCheckAt', '<=', Date.now()).where('refundNextCheckAt', '>', 0).orderBy('refundNextCheckAt').limit(20).get();
  return snaps.docs.map(d => snapToObject<Order>(d));
}
export async function deferRefund(id: string): Promise<void> {
  const ref = orders.doc(id);
  await db.runTransaction(async tx => { const snap = await tx.get(ref); if (snap.exists && snap.data()?.paymentStatus !== 'refunded') tx.update(ref, { refundNextCheckAt: Date.now() + 15*60000 }); });
}
export async function pendingPaymentPage(cursor?: string) {
  return paginate<Order>(orders.where('status', '==', 'pending_payment').orderBy('createdAt', 'desc'), orders, 30, cursor);
}
