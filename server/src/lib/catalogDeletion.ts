import type { Transaction } from 'firebase-admin/firestore';
import { db } from '../config/firebase';
import { conflict } from './errors';

/** Legacy orders store IDs inside item objects, not independently indexed arrays. */
export async function assertNoOrderReferences(tx: Transaction, field: 'productId' | 'collectionId', id: string) {
  const orders = await tx.get(db.collection('orders').select('items'));
  if (orders.docs.some(doc => {
    const items = doc.data().items;
    return Array.isArray(items) && items.some(item => item?.[field] === id);
  })) {
    throw conflict('This record is referenced by an order. Archive it instead to preserve purchase and payment history.', 'CATALOG_ORDER_REFERENCE');
  }
}
