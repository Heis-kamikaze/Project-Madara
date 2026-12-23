import type { Transaction } from 'firebase-admin/firestore';
import { db } from '../config/firebase';
import { conflict } from './errors';

/** Until migration completes use the conservative legacy fallback. Never assume missing indexed arrays mean no references. */
export async function assertNoOrderReferences(tx: Transaction, field: 'productId' | 'collectionId', id: string) {
  const orders = db.collection('orders');
  const migration = await tx.get(db.collection('migrationState').doc('orderCatalogReferencesV9'));
  const indexed = await tx.get(orders.where(field === 'productId' ? 'productIds' : 'collectionIds', 'array-contains', id).limit(1));
  let referenced = !indexed.empty;
  if (!referenced && migration.data()?.complete !== true) {
    const legacy = await tx.get(orders.select('items'));
    referenced = legacy.docs.some(doc => Array.isArray(doc.data().items) && doc.data().items.some((item: { productId?: string; collectionId?: string }) => item?.[field] === id));
  }
  if (referenced) throw conflict('This record is referenced by an order. Archive it instead to preserve purchase and payment history.', 'CATALOG_ORDER_REFERENCE');
}
