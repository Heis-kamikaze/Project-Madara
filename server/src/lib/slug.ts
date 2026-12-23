import type { CollectionReference } from 'firebase-admin/firestore';
import { slugify } from './ids';

/** Returns a slug unique within `collection` (appends -2, -3… on clashes). */
export async function uniqueSlug(collection: CollectionReference, base: string, excludeId?: string): Promise<string> {
  const root = slugify(base);
  for (let i = 0; i < 50; i += 1) {
    const candidate = i === 0 ? root : `${root}-${i + 1}`;
    const clash = await collection.where('slug', '==', candidate).limit(2).get();
    if (clash.docs.every((d) => d.id === excludeId)) return candidate;
  }
  return `${root}-${Date.now().toString(36)}`;
}


import type { Transaction } from 'firebase-admin/firestore';
import { db } from '../config/firebase';
import { conflict } from './errors';
export async function claimSlug(tx: Transaction, collection: CollectionReference, base: string, id: string): Promise<{ slug: string; lock: import("firebase-admin/firestore").DocumentReference }> {
  const root = slugify(base);
  for (let i = 0; i < 50; i++) {
    const suffix = i === 0 ? '' : `-${i + 1}`;
    const slug = `${root.slice(0, 80 - suffix.length)}${suffix}`;
    const lock = db.collection('catalogSlugs').doc(`${collection.id}:${slug}`);
    const existing = await tx.get(lock);
    if (existing.exists && existing.data()?.ownerId !== id) continue;
    const clash = await tx.get(collection.where('slug', '==', slug).limit(2));
    if (clash.docs.every(d => d.id === id)) return { slug, lock };
  }
  throw conflict('Could not allocate a unique slug', 'SLUG_CONFLICT');
}
