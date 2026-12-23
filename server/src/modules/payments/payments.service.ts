import { createHmac, timingSafeEqual } from 'crypto';
import { db } from '../../config/firebase';
import { env } from '../../config/env';
import { AppError, badRequest, conflict, forbidden } from '../../lib/errors';
import { randomCode } from '../../lib/ids';
import { logger } from '../../lib/logger';
import { can } from '../../middleware/authorize';
import type { AuthUser } from '../../types/express';
import type { Order } from '../../types/models';
import * as orders from '../orders/orders.service';

interface PaystackEnvelope<T> {
  status: boolean;
  message: string;
  data: T;
}

async function paystack<T>(path: string, init: { method?: 'GET' | 'POST'; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${env.PAYSTACK_BASE_URL}${path}`, {
      method: init.method ?? 'GET',
      headers: { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`, 'Content-Type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    logger.error('Could not reach Paystack', err);
    throw new AppError(502, 'PAYMENT_PROVIDER_UNREACHABLE', 'The payment provider could not be reached. Please try again.');
  }
  const json = (await res.json().catch(() => null)) as PaystackEnvelope<T> | null;
  if (!res.ok || !json || json.status !== true) {
    logger.warn('Paystack returned an error', { status: res.status, message: json?.message });
    throw new AppError(502, 'PAYMENT_PROVIDER_ERROR', json?.message ?? 'The payment provider rejected the request');
  }
  return json.data;
}

export interface InitializedPayment {
  authorizationUrl: string;
  accessCode: string;
  reference: string;
  amountNgn: number;
}

/** Starts a Paystack checkout for one of the caller's unpaid orders. */
export async function initialize(orderId: string, user: AuthUser): Promise<InitializedPayment> {
  const order = await orders.getRaw(orderId);
  if (order.userId !== user.uid) throw forbidden('This is not your order');
  if (order.status !== 'pending_payment' || order.paymentStatus !== 'unpaid') throw conflict('This order is not awaiting payment', 'INVALID_STATE');
  const email = order.userEmail ?? user.email;
  if (!email) throw badRequest('Your account needs an email address before you can pay', undefined, 'EMAIL_REQUIRED');
  if (order.totalNgn <= 0) throw badRequest('This order has nothing to pay', undefined, 'NOTHING_TO_PAY');

  // Reuse a checkout that is still payable; do not create a second charge while
  // an existing transfer/card payment may be processing.
  let expectedReference = order.paymentReference;
  if (expectedReference) {
    if (order.paymentInitStartedAt) {
      if (Date.now() - order.paymentInitStartedAt < 120_000) {
        throw conflict('Payment is being opened. Try again shortly.', 'PAYMENT_INITIALIZING');
      }
      // A crashed initializer never delivered a URL. Its reference stays in history.
      await orders.releasePaymentInitialization(order.id, expectedReference);
      expectedReference = null;
    } else {
      const verified = await verify(expectedReference, user);
      if (verified.order.status !== 'pending_payment' || verified.order.paymentStatus !== 'unpaid' || verified.order.paymentReference !== expectedReference) {
        throw conflict('This order has already been updated. Open it for the latest status.', 'PAYMENT_STATE_CHANGED');
      }
      if (!['failed', 'abandoned'].includes(verified.providerStatus)) {
        if (['ongoing', 'pending', 'processing', 'queued'].includes(verified.providerStatus) &&
            verified.order.paymentAuthorizationUrl && verified.order.paymentAccessCode) {
          return { authorizationUrl: verified.order.paymentAuthorizationUrl, accessCode: verified.order.paymentAccessCode, reference: expectedReference, amountNgn: order.totalNgn };
        }
        throw conflict('Payment is not ready to retry. Check its status or contact support.', 'PAYMENT_IN_PROGRESS');
      }
    }
  }

  const reference = `${order.orderNumber}-${randomCode(12)}`;
  await orders.claimPayment(order.id, expectedReference, reference);
  try {
    const data = await paystack<{ authorization_url: string; access_code: string; reference: string }>('/transaction/initialize', {
      method: 'POST',
      body: {
        email,
        amount: order.totalNgn * 100,
        currency: 'NGN',
        reference,
        callback_url: env.PAYMENT_CALLBACK_URL,
        metadata: { orderId: order.id, orderNumber: order.orderNumber },
      },
    });
    if (data.reference !== reference || !data.authorization_url || !data.access_code) {
      throw new AppError(502, 'PAYMENT_PROVIDER_ERROR', 'Invalid checkout response from Paystack');
    }
    await orders.finishPaymentInitialization(order.id, reference, data.authorization_url, data.access_code);
    return { authorizationUrl: data.authorization_url, accessCode: data.access_code, reference, amountNgn: order.totalNgn };
  } catch (error) {
    await orders.releasePaymentInitialization(order.id, reference);
    throw error;
  }
}

interface PaystackTransaction {
  status: string;
  reference: string;
  amount: number;
  currency: string;
  metadata?: { orderId?: string } | null;
}

/** Called when the customer returns from Paystack; confirms with Paystack instead of trusting the browser. */
export async function verify(reference: string, user: AuthUser): Promise<{ order: Order; paid: boolean; providerStatus: string }> {
  const order = await orders.findByReference(reference);
  if (!order || (order.userId !== user.uid && !can(user, 'orders:read'))) {
    throw new AppError(404, 'NOT_FOUND', 'No order found for that payment reference');
  }

  const tx = await paystack<PaystackTransaction>(`/transaction/verify/${encodeURIComponent(reference)}`);
  if (tx.reference !== reference) throw new AppError(502, 'PAYMENT_REFERENCE_MISMATCH', 'Paystack returned a different reference');
  if (tx.status !== 'success') {
    const latest = await orders.recordPaymentStatus(order.id, reference, tx.status);
    return { order: latest, paid: false, providerStatus: tx.status };
  }

  if (!Number.isSafeInteger(tx.amount) || typeof tx.currency !== 'string') throw new AppError(502, 'PAYMENT_PROVIDER_ERROR', 'Paystack returned invalid payment details');
  const result = await orders.markPaid(order.id, { reference, amountKobo: tx.amount, currency: tx.currency });
  return { order: result.order, paid: result.order.paymentStatus === 'paid' && ['paid', 'processing', 'shipped', 'delivered'].includes(result.order.status) && result.order.paymentReference === reference, providerStatus: tx.status };
}

export function isValidSignature(rawBody: Buffer, signature: string | undefined): boolean {
  if (!signature) return false;
  const expected = createHmac('sha512', env.PAYSTACK_SECRET_KEY).update(rawBody).digest('hex');
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

interface PaystackEvent {
  event: string;
  data?: PaystackTransaction;
}

/** Handles a verified webhook. Unknown events are acknowledged and ignored. */
export async function handleWebhookEvent(event: PaystackEvent): Promise<void> {
  if (event.event !== 'charge.success' || !event.data) return;
  const { reference, amount, currency, status } = event.data;
  if (status !== 'success' || typeof reference !== 'string' || !Number.isSafeInteger(amount) || typeof currency !== 'string') return;
  const order = await orders.findByReference(reference);
  if (!order) {
    logger.warn(`Webhook for unknown order (reference ${reference})`);
    return;
  }
  await orders.markPaid(order.id, { reference, amountKobo: amount, currency });
}


interface ProviderRefund { id: number; reference: string; amount: number; currency: string; status: string }
/** Lookup before creating and use the same provider reference even after a network timeout. */
export async function reconcileRefund(order: Order): Promise<Order> {
  if (!order.refundReference || !order.paymentReference || order.paymentStatus === 'refunded') return order;
  const reference = order.refundReference;
  const lookup = async () => (await paystack<ProviderRefund[]>(`/refund?reference=${encodeURIComponent(reference)}`)).find(r => r.reference === reference);
  let result = await lookup();
  if (!result && order.refundStatus === 'requested') {
    try {
      result = await paystack<ProviderRefund>('/refund', { method: 'POST', body: { transaction: order.paymentReference, reference, amount: order.paidAmountKobo, currency: 'NGN' } });
    } catch (error) {
      result = await lookup();
      if (!result) throw error;
    }
  }
  if (!result) throw new AppError(502, 'REFUND_NOT_FOUND', 'The refund could not yet be found at Paystack.');
  return orders.applyRefund(order.id, result);
}

export async function requestRefund(id: string, actor: AuthUser, restock: boolean, note?: string): Promise<Order> {
  const order = await orders.claimRefund(id, actor, restock, note);
  try { return await reconcileRefund(order); }
  catch (err) { logger.warn(`Refund ${order.refundReference} requires reconciliation`, err); return orders.getRaw(id); }
}

export async function reconcilePendingRefunds() {
  const pending = await orders.dueRefunds();
  let failures = 0, checked = 0;
  const deadline = Date.now() + 20_000;
  for (const order of pending) {
    if (Date.now() >= deadline) break;
    checked++;
    try { await reconcileRefund(order); }
    catch (err) { failures++; logger.warn(`Refund reconciliation failed for ${order.id}`, err); await orders.deferRefund(order.id); }
  }
  return { checked, failures };
}

export async function reconcilePendingPayments() {
  const checkpoint = db.collection('jobState').doc('pendingPayments');
  const cursor = (await checkpoint.get()).data()?.cursor as string | undefined;
  const page = await orders.pendingPaymentPage(cursor || undefined);
  let checked = 0, failures = 0, last: string | null = null, capped = false;
  const deadline = Date.now() + 35_000;
  for (const order of page.items) {
    if (Date.now() >= deadline) { capped = true; break; }
    last = order.id;
    if (!order.paymentReference) continue;
    if (order.paymentInitStartedAt) {
      if (Date.now() - order.paymentInitStartedAt > 120_000 && !order.paymentAuthorizationUrl) await orders.releasePaymentInitialization(order.id, order.paymentReference);
      continue;
    }
    try {
      const tx = await paystack<PaystackTransaction>(`/transaction/verify/${encodeURIComponent(order.paymentReference)}`);
      if (tx.reference !== order.paymentReference || !Number.isSafeInteger(tx.amount) || typeof tx.currency !== 'string') throw Error('Invalid payment verification response');
      if (tx.status === 'success') await orders.markPaid(order.id, { reference: tx.reference, amountKobo: tx.amount, currency: tx.currency });
      else await orders.recordPaymentStatus(order.id, tx.reference, tx.status);
      checked++;
    } catch (err) { failures++; logger.warn(`Payment reconciliation failed for ${order.id}`, err); }
  }
  await checkpoint.set({ cursor: capped ? last : page.nextCursor });
  return { checked, failures };
}
