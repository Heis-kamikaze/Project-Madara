import type { DocumentSnapshot } from 'firebase-admin/firestore';
import { FieldValue, Timestamp, db } from '../../config/firebase';
import { badRequest, conflict, forbidden, notFound } from '../../lib/errors';
import { paginate, compareValues, snapToObject, toTimestamp } from '../../lib/firestore';
import { assertNoOrderReferences } from '../../lib/catalogDeletion';
import { auditInTransaction } from '../../lib/audit';
import type { AuthUser } from '../../types/express';
import { claimSlug } from '../../lib/slug';
import type { ArchiveReason, Collection, CollectionStatus, Product } from '../../types/models';

const collections = db.collection('collections');
const products = db.collection('products');

export type Availability = 'upcoming' | 'live' | 'ended';

export function availabilityOf(c: Pick<Collection, 'availableFrom' | 'availableUntil'>, now = new Date()): Availability {
  if (c.availableFrom && new Date(c.availableFrom) > now) return 'upcoming';
  if (c.availableUntil && new Date(c.availableUntil) <= now) return 'ended';
  return 'live';
}

/** A collection accepts orders only while it is active AND inside its availability window. */
export function isOrderable(c: Collection, now = new Date()): boolean {
  return !c.deletedAt && c.status === 'active' && availabilityOf(c, now) === 'live';
}

export type CollectionView = Collection & { availability: Availability; orderable: boolean };

export function withDerived(c: Collection): CollectionView {
  return { ...c, availability: availabilityOf(c), orderable: isOrderable(c) };
}

export interface ListFilters {
  status?: CollectionStatus | 'all';
  releaseFrom?: string;
  releaseTo?: string;
  sort: 'release' | 'created' | 'title';
  order: 'asc' | 'desc';
}

export async function list(filters: ListFilters, staff: boolean): Promise<CollectionView[]> {
  const requested = filters.status ?? 'active';
  let statuses: CollectionStatus[];
  if (requested === 'all') statuses = staff ? ['draft', 'active', 'archived'] : ['active', 'archived'];
  else if (requested === 'draft') {
    if (!staff) throw forbidden('Draft collections are only visible to staff');
    statuses = ['draft'];
  } else statuses = [requested];

  const snaps = await collections.where('status', 'in', statuses).get();
  let items = snaps.docs.map((d) => snapToObject<Collection>(d));

  const sortKey = (c: Collection) => c.availableFrom ?? c.createdAt;
  if (filters.releaseFrom) {
    const from = new Date(filters.releaseFrom).getTime();
    items = items.filter((c) => new Date(sortKey(c)).getTime() >= from);
  }
  if (filters.releaseTo) {
    const to = new Date(filters.releaseTo).getTime();
    items = items.filter((c) => new Date(sortKey(c)).getTime() <= to);
  }

  const dir = filters.order === 'asc' ? 1 : -1;
  items.sort((a, b) => {
    if (filters.sort === 'title') return dir * a.title.localeCompare(b.title);
    if (filters.sort === 'created') return dir * compareValues(a.createdAt, b.createdAt);
    return dir * compareValues(sortKey(a), sortKey(b));
  });
  return items.map(withDerived);
}

export async function getRaw(idOrSlug: string): Promise<Collection> {
  let snap: DocumentSnapshot | undefined = await collections.doc(idOrSlug).get();
  if (!snap.exists) {
    const bySlug = await collections.where('slug', '==', idOrSlug).limit(1).get();
    snap = bySlug.docs[0];
  }
  if (!snap || !snap.exists) throw notFound('Collection not found');
  return snapToObject<Collection>(snap);
}

/** Collection plus its pieces. Drafts (and draft pieces) are hidden from the public. */
export async function getWithPieces(idOrSlug: string, staff: boolean): Promise<{ collection: CollectionView; pieces: Product[] }> {
  const c = await getRaw(idOrSlug);
  if (c.deletedAt || (c.status === 'draft' && !staff)) throw notFound('Collection not found');
  const snaps = await products.where('collectionId', '==', c.id).get();
  const pieces = snaps.docs
    .map((d) => snapToObject<Product>(d))
    .filter((p) => !p.deletedAt && (staff || p.status !== 'draft'))
    .sort((a, b) => compareValues(a.releaseAt ?? a.createdAt, b.releaseAt ?? b.createdAt));
  return { collection: withDerived(c), pieces };
}

export interface CollectionInput {
  title: string;
  slug?: string;
  story: string;
  coverImageUrl: string | null;
  availableFrom: string | null;
  availableUntil: string | null;
}

export async function create(input: CollectionInput, actorUid: string): Promise<CollectionView> {

  const ref = collections.doc();
  await db.runTransaction(async tx => {
    const { slug, lock } = await claimSlug(tx, collections, input.slug ?? input.title, ref.id);
    tx.set(lock, { ownerId: ref.id });
    tx.create(ref, {
    slug,
    title: input.title,
    story: input.story,
    coverImageUrl: input.coverImageUrl,
    status: 'draft',
    availableFrom: toTimestamp(input.availableFrom),
    availableUntil: toTimestamp(input.availableUntil),
    archivedAt: null,
    archiveReason: null,
    createdBy: actorUid,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  });
  return withDerived(snapToObject<Collection>(await ref.get()));
}

export interface CollectionUpdate extends Partial<CollectionInput> {
  /** Explicit restore; a forward extension of an archived window also restores it. */
  restore?: boolean;
  /** Legacy archives did not record provenance. Opt in only after reviewing those pieces. */
  restoreLegacyPieces?: boolean;
}

export async function update(id: string, patch: CollectionUpdate): Promise<CollectionView> {
  const ref = collections.doc(id);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.data()?.deletedAt) throw notFound('Collection not found');
    const current = snapToObject<Collection>(snap);
    const now = new Date();
    const from = patch.availableFrom !== undefined ? patch.availableFrom : current.availableFrom;
    const until = patch.availableUntil !== undefined ? patch.availableUntil : current.availableUntil;
    if (from && until && new Date(until) <= new Date(from)) throw badRequest('availableUntil must be after availableFrom');

    const next: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };
    if (patch.title !== undefined) next.title = patch.title;
    if (patch.story !== undefined) next.story = patch.story;
    if (patch.coverImageUrl !== undefined) next.coverImageUrl = patch.coverImageUrl;
    const slugClaim = patch.slug !== undefined ? await claimSlug(tx, collections, patch.slug, id) : null;
    if (slugClaim) next.slug = slugClaim.slug;
    if (patch.availableFrom !== undefined) next.availableFrom = toTimestamp(patch.availableFrom);
    if (patch.availableUntil !== undefined) next.availableUntil = toTimestamp(patch.availableUntil);

    const extended = !!patch.availableUntil && new Date(patch.availableUntil) > now &&
      (!current.availableUntil || new Date(patch.availableUntil) > new Date(current.availableUntil));
    const restoring = current.status === 'archived' && (patch.restore === true || extended);
    if (patch.restore && !restoring) throw conflict('Only archived collections can be restored', 'INVALID_STATE');
    if (patch.restoreLegacyPieces && !restoring) throw badRequest('Legacy pieces can only be restored with their archived collection');
    if (restoring) {
      if (until && new Date(until) <= now) throw conflict('Move Available until to a future date, or clear it, before restoring.', 'WINDOW_ENDED');
      if (!(patch.coverImageUrl !== undefined ? patch.coverImageUrl : current.coverImageUrl)) throw badRequest('Add cover art before restoring', undefined, 'COVER_REQUIRED');
      const pieceSnaps = await tx.get(products.where('collectionId', '==', id));
      const restorePieces = pieceSnaps.docs.filter((d) => {
        const p = snapToObject<Product>(d);
        return !p.deletedAt && p.status === 'archived' && (p.archivedByCollectionId === id ||
          (patch.restoreLegacyPieces === true && p.archivedByCollectionId === undefined));
      });
      // Keep all lifecycle writes atomic, including inventory-sensitive piece status.
      if (restorePieces.length > (slugClaim ? 498 : 499)) throw conflict('Too many pieces for an atomic restore. Restore requires administrator maintenance.', 'COLLECTION_TOO_LARGE');
      for (const d of restorePieces) {
        const p = snapToObject<Product>(d);
        tx.update(d.ref, { status: p.stock > 0 ? 'active' : 'sold_out', archivedByCollectionId: null, updatedAt: FieldValue.serverTimestamp() });
      }
      Object.assign(next, { status: 'active', archivedAt: null, archiveReason: null });
    }
    if (slugClaim) tx.set(slugClaim.lock, { ownerId: id });
    tx.update(ref, next);
  });
  return withDerived(snapToObject<Collection>(await ref.get()));
}

export async function publish(id: string): Promise<CollectionView> {
  const ref = collections.doc(id);
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.data()?.deletedAt) throw notFound('Collection not found');
    const c = snapToObject<Collection>(snap);
    if (c.status !== 'draft') throw conflict('Only draft collections can be published', 'INVALID_STATE');
    if (!c.coverImageUrl) throw badRequest('Add cover art before publishing', undefined, 'COVER_REQUIRED');
    tx.update(ref, { status: 'active', updatedAt: FieldValue.serverTimestamp() });
  });
  return withDerived(snapToObject<Collection>(await ref.get()));
}

/** Archive only if the current state still satisfies the triggering reason.
 * Reading the collection and its pieces in one transaction prevents stale jobs from
 * undoing a reschedule/restore and prevents an archive racing a stock update.
 */
async function archiveTransition(id: string, reason: ArchiveReason): Promise<boolean> {
  const ref = collections.doc(id);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      if (reason !== 'manual') return false;
      throw notFound('Collection not found');
    }
    const c = snapToObject<Collection>(snap);
    if (c.deletedAt || c.status === 'archived') return false;
    if (c.status === 'draft') {
      if (reason !== 'manual') return false;
      throw conflict('Draft collections cannot be archived; delete them instead', 'INVALID_STATE');
    }
    if (reason === 'expired' && (!c.availableUntil || new Date(c.availableUntil) > new Date())) return false;
    const pieceSnaps = await tx.get(products.where('collectionId', '==', id));
    const published = pieceSnaps.docs.filter((d) => !d.data().deletedAt && d.data().status !== 'draft');
    if (reason === 'sold_out' && (!published.length || !published.every((d) => ['sold_out', 'archived'].includes(d.data().status)))) return false;
    const live = published.filter((d) => d.data().status === 'active');
    if (live.length > 499) throw conflict('Too many pieces for an atomic archive. Archive requires administrator maintenance.', 'COLLECTION_TOO_LARGE');
    for (const d of live) tx.update(d.ref, { status: 'archived', archivedByCollectionId: id, updatedAt: FieldValue.serverTimestamp() });
    tx.update(ref, {
      status: 'archived', archivedAt: FieldValue.serverTimestamp(), archiveReason: reason, updatedAt: FieldValue.serverTimestamp(),
    });
    return true;
  });
}

export async function archive(id: string, reason: ArchiveReason): Promise<CollectionView> {
  await archiveTransition(id, reason);
  return withDerived(await getRaw(id));
}

/** Called after payments: archives a collection once every non-draft piece is gone. */
export async function archiveIfSoldOut(collectionId: string): Promise<boolean> {
  return archiveTransition(collectionId, 'sold_out');
}

/** Job: archives active collections whose availability window has closed. */
export async function archiveExpired(): Promise<string[]> {
  const now = new Date();
  const snaps = await collections.where('status', '==', 'active').where('availableUntil', '<=', Timestamp.fromDate(now)).orderBy('availableUntil').limit(100).get();
  const archived: string[] = [];
  for (const d of snaps.docs) {
    const c = snapToObject<Collection>(d);
    if (c.availableUntil && new Date(c.availableUntil) <= now && await archiveTransition(c.id, 'expired')) archived.push(c.id);
  }
  return archived;
}

export async function remove(id: string, actor?: AuthUser): Promise<void> {
  const ref = collections.doc(id);
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.data()?.deletedAt) throw notFound('Collection not found');
    const pieces = await tx.get(products.where('collectionId', '==', id));
    if (pieces.docs.some(d => !d.data().deletedAt)) throw conflict('Move or delete all pieces first.', 'COLLECTION_NOT_EMPTY');
    await assertNoOrderReferences(tx, 'collectionId', id);
    const landing = db.collection('siteConfig').doc('landing');
    const config = await tx.get(landing);
    if (config.data()?.featuredCollectionId === id) tx.update(landing, { featuredCollectionId: null, updatedAt: FieldValue.serverTimestamp() });
    tx.update(ref, { previousStatus: snap.data()!.status, status: 'deleted', deletedAt: FieldValue.serverTimestamp(), deletedBy: actor?.uid ?? null, updatedAt: FieldValue.serverTimestamp() });
    auditInTransaction(tx, actor, 'collection.delete', 'collection', id);
  });
}

export async function restoreDeleted(id: string, actor: AuthUser): Promise<CollectionView> {
  const ref = collections.doc(id);
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists || !snap.data()?.deletedAt) throw notFound('Deleted collection not found');
    tx.update(ref, { status: snap.data()!.previousStatus === 'draft' ? 'draft' : 'archived', deletedAt: null, deletedBy: null, archiveReason: 'manual', updatedAt: FieldValue.serverTimestamp() });
    auditInTransaction(tx, actor, 'collection.restore', 'collection', id);
  });
  return withDerived(await getRaw(id));
}

export async function listTrash(limit = 100, cursor?: string) {
  const page = await paginate<Collection>(collections.where('status', '==', 'deleted').orderBy('deletedAt', 'desc'), collections, limit, cursor);
  return page;
}

export async function listStaffPage(limit: number, cursor?: string) {
  const page = await paginate<Collection>(collections.where('status', 'in', ['draft','active','archived']).orderBy('createdAt', 'desc'), collections, limit, cursor);
  return { items: page.items.map(withDerived), nextCursor: page.nextCursor };
}
