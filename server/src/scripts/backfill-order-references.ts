import { FieldPath } from 'firebase-admin/firestore';
import { db, FieldValue } from '../config/firebase';
import { logger } from '../lib/logger';

// Run only after all V8 writers are stopped. V9 writes both arrays on every new order.
async function main() {
  const orders = db.collection('orders');
  const marker = db.collection('migrationState').doc('orderCatalogReferencesV9');
  await marker.set({ complete: false, startedAt: FieldValue.serverTimestamp() });
  let cursor: string | undefined, processed = 0;
  for (;;) {
    let query = orders.orderBy(FieldPath.documentId()).limit(200);
    if (cursor) query = query.startAfter(cursor);
    const page = await query.get();
    if (page.empty) break;
    const batch = db.batch();
    for (const doc of page.docs) {
      const items = doc.data().items;
      if (!Array.isArray(items) || items.some(i => !i || typeof i.productId !== 'string' || (i.collectionId != null && typeof i.collectionId !== 'string'))) throw Error(`Invalid legacy items in order ${doc.id}; repair before retrying.`);
      const productIds = [...new Set(items.map(i => i.productId))];
      const collectionIds = [...new Set(items.map(i => i.collectionId).filter(Boolean))];
      batch.update(doc.ref, { productIds, collectionIds });
    }
    await batch.commit(); processed += page.size; cursor = page.docs.at(-1)!.id;
    logger.info(`Backfilled ${processed} orders`);
  }
  await marker.set({ complete: true, processed, completedAt: FieldValue.serverTimestamp() }, { merge: true });
}
main().catch(err => { logger.error('Backfill failed; legacy reference checks remain enabled', err); process.exitCode = 1; });
