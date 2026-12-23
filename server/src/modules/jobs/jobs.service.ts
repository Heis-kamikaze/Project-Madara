import { db } from '../../config/firebase';
import { randomUUID } from 'crypto';
import * as payments from '../payments/payments.service';
import { deliverOutbox } from '../inbox/inbox.service';
import { logger } from '../../lib/logger';
import * as collections from '../collections/collections.service';
import * as orders from '../orders/orders.service';
import { geocodePaidOrders } from '../map/geocoding-job';

export const JOB_NAMES = ['archive-collections', 'cancel-stale-orders', 'geocode-paid-orders', 'reconcile-refunds', 'deliver-outbox', 'reconcile-payments'] as const;
export type JobName = (typeof JOB_NAMES)[number];

const JOBS: Record<JobName, () => Promise<unknown>> = {
  'reconcile-refunds': payments.reconcilePendingRefunds,
  'deliver-outbox': deliverOutbox,
  'reconcile-payments': payments.reconcilePendingPayments,
  'geocode-paid-orders': geocodePaidOrders,
  /** Collections whose availability window has closed move to the archive. */
  'archive-collections': async () => ({ archived: await collections.archiveExpired() }),
  /** Orders never paid within STALE_ORDER_HOURS are cancelled. */
  'cancel-stale-orders': async () => ({ cancelled: await orders.cancelStale() }),
};

/** Every job is idempotent, so running them twice (or on two instances) is harmless. */
async function runLeased(name: JobName): Promise<unknown> {
  const ref = db.collection('jobState').doc(`lease-${name}`), token = randomUUID();
  const acquired = await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if ((snap.data()?.leaseUntil ?? 0) > Date.now()) return false;
    tx.set(ref, { token, leaseUntil: Date.now() + 180000 });
    return true;
  });
  if (!acquired) return { skipped: 'already running' };
  try { return await JOBS[name](); }
  finally { await db.runTransaction(async tx => { const snap = await tx.get(ref); if (snap.data()?.token === token) tx.update(ref, { leaseUntil: 0 }); }); }
}

export async function run(which: JobName | 'all'): Promise<Record<string, unknown>> {
  const names = which === 'all' ? [...JOB_NAMES] : [which];
  const result: Record<string, unknown> = {};
  for (const name of names) {
    try {
      result[name] = await runLeased(name);
    } catch (err) {
      logger.error(`Job ${name} failed`, err);
      result[name] = { error: (err as Error).message };
    }
  }
  return result;
}
