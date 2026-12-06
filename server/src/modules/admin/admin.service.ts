import { AggregateField, db } from '../../config/firebase';
import { ROLE_PERMISSIONS, ROLES } from '../../config/permissions';
import { paginate } from '../../lib/firestore';

import { collectMetrics } from './stats-metrics';
import { describeFirebaseError } from '../../lib/firebaseErrors';
import { logger } from '../../lib/logger';

const count = async (col: string, field?: string, value?: string) => {
  const base = db.collection(col);
  const q = field !== undefined && value !== undefined ? base.where(field, '==', value) : base;
  return (await q.count().get()).data().count;
};

/** Keep paid count independent of the totalNgn field and revenue index. */
export async function stats() {
  const paid = db.collection('orders').where('paymentStatus', '==', 'paid');
  const m = await collectMetrics({
    revenueNgn: async () => (await paid.aggregate({ revenueNgn: AggregateField.sum('totalNgn') }).get()).data().revenueNgn,
    paid: () => count('orders', 'paymentStatus', 'paid'),
    totalOrders: () => count('orders'),
    pending: () => count('orders', 'status', 'pending_payment'),
    attention: () => count('orders', 'status', 'needs_attention'),
    activePieces: () => count('products', 'status', 'active'),
    soldOutPieces: () => count('products', 'status', 'sold_out'),
    activeCollections: () => count('collections', 'status', 'active'),
    archivedCollections: () => count('collections', 'status', 'archived'),
    requested: () => count('consultations', 'status', 'requested'),
    confirmed: () => count('consultations', 'status', 'confirmed'),
    openChats: () => count('supportConversations', 'status', 'open'),
    customers: () => count('users', 'role', 'customer'),
  }, (metric, error) => {
    const failure = describeFirebaseError(error);
    logger.error(`[admin.stats] ${metric}: ${failure?.code ?? 'METRIC_FAILED'}`, failure?.hint ?? error);
  });
  return {
    orders: { total: m.totalOrders, paid: m.paid, pendingPayment: m.pending, needsAttention: m.attention, revenueNgn: m.revenueNgn },
    pieces: { active: m.activePieces, soldOut: m.soldOutPieces },
    collections: { active: m.activeCollections, archived: m.archivedCollections },
    consultations: { requested: m.requested, confirmed: m.confirmed },
    support: { openConversations: m.openChats },
    customers: m.customers,
  };
}

export function roleMatrix() {
  return ROLES.map((role) => ({ role, permissions: ROLE_PERMISSIONS[role] }));
}

export function auditLogs(limit: number, cursor?: string) {
  const logs = db.collection('auditLogs');
  return paginate<Record<string, unknown>>(logs.orderBy('createdAt', 'desc'), logs, limit, cursor);
}
