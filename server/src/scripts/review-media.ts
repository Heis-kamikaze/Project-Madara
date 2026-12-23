/** Read-only media review. Never deletes anything. Run off peak against a backup if possible. */
import { FieldPath } from 'firebase-admin/firestore';
import type { CollectionReference } from 'firebase-admin/firestore';
import { cloudinary } from '../config/cloudinary';
import { db } from '../config/firebase';
import { env } from '../config/env';

type Asset = { public_id: string; resource_type: string; created_at: string; bytes: number };
async function main() {
  const assets: Asset[] = [];
  for (const resourceType of ['image', 'video'] as const) {
    let cursor: string | undefined;
    do {
      const page = await cloudinary.api.resources({ resource_type: resourceType, type: 'upload', prefix: `${env.CLOUDINARY_FOLDER}/`, max_results: 500, ...(cursor ? { next_cursor: cursor } : {}) });
      assets.push(...page.resources as Asset[]); cursor = page.next_cursor;
    } while (cursor);
  }
  const ids = new Set(assets.map(a => a.public_id)), used = new Set<string>();
  function inspect(value: unknown) {
    if (typeof value === 'string') {
      let text = value;
      try { text = decodeURIComponent(value); } catch { /* keep raw URL */ }
      const start = text.indexOf(`${env.CLOUDINARY_FOLDER}/`);
      if (start < 0) return;
      // Path segments may be followed by a file extension, query or prose. Match known ids conservatively.
      const tail = text.slice(start);
      for (const id of ids) if (tail.includes(id)) used.add(id);
    } else if (Array.isArray(value)) value.forEach(inspect);
    else if (value && typeof value === 'object') Object.values(value).forEach(inspect);
  }
  let docs = 0;
  async function scan(collection: CollectionReference): Promise<void> {
    let cursor: string | undefined;
    for (;;) {
      let query = collection.orderBy(FieldPath.documentId()).limit(200);
      if (cursor) query = query.startAfter(cursor);
      const page = await query.get(); if (page.empty) break;
      for (const doc of page.docs) {
        docs++; inspect(doc.data());
        for (const child of await doc.ref.listCollections()) await scan(child);
      }
      cursor = page.docs.at(-1)!.id;
    }
  }
  for (const collection of await db.listCollections()) await scan(collection);
  const olderThan = Date.now() - 30*24*60*60*1000;
  const candidates = assets.filter(a => !used.has(a.public_id) && Date.parse(a.created_at) < olderThan);
  console.log(JSON.stringify({ scannedDocuments: docs, scannedAssets: assets.length, referencedAssets: used.size, candidates, warning: 'Review only. Missing parents, external URLs, in-flight uploads, provider aliases and non-Firestore references may not be represented. Never delete automatically from this output.' }, null, 2));
}
main().catch(err => { console.error('Media review incomplete; do not use partial results.', err); process.exitCode = 1; });
