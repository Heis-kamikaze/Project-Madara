import type { DocumentSnapshot } from 'firebase-admin/firestore';
import { FieldValue, db } from '../../config/firebase';
import { badRequest, conflict, forbidden, notFound } from '../../lib/errors';
import { paginate, compareValues, snapToObject, toTimestamp } from '../../lib/firestore';
import { assertNoOrderReferences } from '../../lib/catalogDeletion';
import { auditInTransaction } from '../../lib/audit';
import type { AuthUser } from '../../types/express';
import { claimSlug } from '../../lib/slug';
import type { Collection, Product, ProductStatus } from '../../types/models';
import { availabilityOf, isOrderable } from '../collections/collections.service';

const products = db.collection('products');
const collections = db.collection('collections');

export interface CollectionSummary {
  id: string;
  title: string;
  slug: string;
  status: Collection['status'];
  availability: ReturnType<typeof availabilityOf>;
}

export type ProductView = Product & { orderable: boolean; collection: CollectionSummary | null };

async function loadCollections(ids: string[]): Promise<Map<string, Collection>> {
  const unique = [...new Set(ids.filter(Boolean))];
  const map = new Map<string, Collection>();
  if (unique.length === 0) return map;
  const snaps = await db.getAll(...unique.map((id) => collections.doc(id)));
  snaps.forEach((s) => {
    if (s.exists) map.set(s.id, snapToObject<Collection>(s));
  });
  return map;
}

/** Adds `orderable` and a collection summary; hides pieces of draft/missing collections from the public. */
async function decorate(items: Product[], staff: boolean): Promise<ProductView[]> {
  const cols = await loadCollections(items.map((p) => p.collectionId).filter((x): x is string => !!x));
  const out: ProductView[] = [];
  for (const p of items) {
    const c = p.collectionId ? cols.get(p.collectionId) ?? null : null;
    if (p.deletedAt || (!staff && p.collectionId && (!c || c.deletedAt || c.status === 'draft'))) continue;
    out.push({
      ...p,
      orderable: p.status === 'active' && p.stock - (p.reservedStock ?? 0) > 0 && (c ? isOrderable(c) : true),
      collection: c ? { id: c.id, title: c.title, slug: c.slug, status: c.status, availability: availabilityOf(c) } : null,
    });
  }
  return out;
}

export interface ListFilters {
  collectionId?: string;
  status?: ProductStatus | 'all';
  minPrice?: number;
  maxPrice?: number;
  releasedFrom?: string;
  releasedTo?: string;
  q?: string;
  sort: 'price' | 'date' | 'release';
  order: 'asc' | 'desc';
  limit: number;
}

export async function list(filters: ListFilters, staff: boolean): Promise<ProductView[]> {
  const requested = filters.status;
  let statuses: ProductStatus[];
  if (requested === 'draft') {
    if (!staff) throw forbidden('Draft pieces are only visible to staff');
    statuses = ['draft'];
  } else if (requested === 'all') statuses = staff ? ['draft', 'active', 'sold_out', 'archived'] : ['active', 'sold_out', 'archived'];
  else if (requested) statuses = [requested];
  else statuses = ['active', 'sold_out'];

  // Single-field queries only (no composite indexes); filtering/sorting happens in memory.
  const query = filters.collectionId
    ? products.where('collectionId', '==', filters.collectionId)
    : products.where('status', 'in', statuses);
  const snaps = await query.get();

  let items = snaps.docs.map((d) => snapToObject<Product>(d)).filter((p) => statuses.includes(p.status));

  if (filters.minPrice !== undefined) items = items.filter((p) => p.priceNgn >= filters.minPrice!);
  if (filters.maxPrice !== undefined) items = items.filter((p) => p.priceNgn <= filters.maxPrice!);
  const releaseOf = (p: Product) => new Date(p.releaseAt ?? p.createdAt).getTime();
  if (filters.releasedFrom) items = items.filter((p) => releaseOf(p) >= new Date(filters.releasedFrom!).getTime());
  if (filters.releasedTo) items = items.filter((p) => releaseOf(p) <= new Date(filters.releasedTo!).getTime());
  if (filters.q) {
    const needle = filters.q.toLowerCase();
    items = items.filter((p) => `${p.title} ${p.story}`.toLowerCase().includes(needle));
  }

  const dir = filters.order === 'asc' ? 1 : -1;
  items.sort((a, b) => {
    if (filters.sort === 'price') return dir * compareValues(a.priceNgn, b.priceNgn);
    if (filters.sort === 'date') return dir * compareValues(a.createdAt, b.createdAt);
    return dir * compareValues(releaseOf(a), releaseOf(b));
  });

  return decorate(items.slice(0, filters.limit), staff);
}

export async function getRaw(idOrSlug: string): Promise<Product> {
  let snap: DocumentSnapshot | undefined = await products.doc(idOrSlug).get();
  if (!snap.exists) {
    const bySlug = await products.where('slug', '==', idOrSlug).limit(1).get();
    snap = bySlug.docs[0];
  }
  if (!snap || !snap.exists) throw notFound('Piece not found');
  return snapToObject<Product>(snap);
}

export async function get(idOrSlug: string, staff: boolean): Promise<ProductView> {
  const p = await getRaw(idOrSlug);
  if (p.deletedAt || (p.status === 'draft' && !staff)) throw notFound('Piece not found');
  const [view] = await decorate([p], staff);
  if (!view) throw notFound('Piece not found');
  return view;
}

export interface ProductInput {
  collectionId: string | null;
  title: string;
  slug?: string;
  story: string;
  priceNgn: number;
  colorName: string;
  colorHex: string | null;
  sizes: string[];
  imageUrls: string[];
  stock: number;
  status: 'draft' | 'active' | 'archived';
  releaseAt: string | null;
}

function normalizeStatus(status: ProductStatus, stock: number): ProductStatus {
  if (status === 'active' && stock === 0) return 'sold_out';
  if (status === 'sold_out' && stock > 0) return 'active';
  return status;
}

export async function create(input: ProductInput, actorUid: string): Promise<ProductView> {

  const ref = products.doc();
  await db.runTransaction(async tx => {
    const parent = input.collectionId ? await tx.get(collections.doc(input.collectionId)) : null;
    if (parent && (!parent.exists || parent.data()?.deletedAt)) {
      throw badRequest('collectionId does not match any collection', undefined, 'UNKNOWN_COLLECTION');
    }
    const { slug, lock } = await claimSlug(tx, products, input.slug ?? input.title, ref.id);
    tx.set(lock, { ownerId: ref.id });
    tx.create(ref, {
      collectionId: input.collectionId,
      slug,
      title: input.title,
      story: input.story,
      priceNgn: input.priceNgn,
      currency: 'NGN',
      colorName: input.colorName,
      colorHex: input.colorHex,
      sizes: input.sizes,
      imageUrls: input.imageUrls,
      stock: input.stock,
      status: normalizeStatus(input.status, input.stock),
      archivedByCollectionId: null,
      releaseAt: toTimestamp(input.releaseAt),
      createdBy: actorUid,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  return get(ref.id, true);
}

export async function update(id: string, patch: Partial<ProductInput>, actor?: AuthUser): Promise<ProductView> {
  const ref = products.doc(id);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.data()?.deletedAt) throw notFound('Piece not found');
    const current = snapToObject<Product>(snap);
    const collectionId = patch.collectionId !== undefined ? patch.collectionId : current.collectionId;
    const restoring = current.status === 'archived' && patch.status === 'active';
    if (current.status !== 'draft' && patch.status === 'draft') throw conflict('Published pieces cannot be returned to draft. Archive them instead.', 'INVALID_STATE');
    if (collectionId && (patch.collectionId !== undefined || restoring)) {
      const parent = await tx.get(collections.doc(collectionId));
      if (!parent.exists || parent.data()?.deletedAt) throw badRequest('collectionId does not match any collection', undefined, 'UNKNOWN_COLLECTION');
      if (restoring) {
        const c = snapToObject<Collection>(parent);
        if (c.status !== 'active' || availabilityOf(c) === 'ended') throw conflict('Restore or reopen the parent collection first, or move the piece to an available collection.', 'COLLECTION_UNAVAILABLE');
      }
    }
    const next: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };
    const assign = <K extends keyof ProductInput>(k: K) => {
      if (patch[k] !== undefined) next[k] = patch[k];
    };
    (['collectionId', 'title', 'story', 'priceNgn', 'colorName', 'colorHex', 'sizes', 'imageUrls', 'stock'] as const).forEach(assign);

    if (patch.releaseAt !== undefined) next.releaseAt = toTimestamp(patch.releaseAt);
    const stock = patch.stock ?? current.stock;
    if (stock < (current.reservedStock ?? 0)) throw conflict('Stock cannot be reduced below the reserved quantity.', 'STOCK_RESERVED');
    if (patch.slug !== undefined) {
      const { slug, lock } = await claimSlug(tx, products, patch.slug, id);
      next.slug = slug; tx.set(lock, { ownerId: id });
    }
    const status = normalizeStatus((patch.status ?? current.status) as ProductStatus, stock);
    next.status = status;
    // An independent archive must not be resurrected by a later collection restore.
    // An ordinary edit to an already archived piece preserves existing provenance.
    if (status !== 'archived' || current.status !== 'archived' || collectionId !== current.collectionId) next.archivedByCollectionId = null;
    tx.update(ref, next);
    if (patch.stock !== undefined && patch.stock !== current.stock) auditInTransaction(tx, actor, 'product.stock.adjust', 'product', id, { from: current.stock, to: stock, reserved: current.reservedStock ?? 0 });
  });
  return get(id, true);
}

export async function remove(id: string, actor?: AuthUser): Promise<void> {
  const ref = products.doc(id);
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.data()?.deletedAt) throw notFound('Piece not found');
    if ((snap.data()?.reservedStock ?? 0) > 0) throw conflict('This piece has active reservations. Wait for payment or cancellation.', 'STOCK_RESERVED');
    const codes = await tx.get(db.collection('authenticityCodes').where('productId', '==', id).limit(1));
    if (!codes.empty) throw conflict('This piece has authenticity codes. Archive it instead.', 'PRODUCT_HAS_AUTHENTICITY');
    await assertNoOrderReferences(tx, 'productId', id);
    tx.update(ref, { previousStatus: snap.data()!.status, status: 'deleted', deletedAt: FieldValue.serverTimestamp(), deletedBy: actor?.uid ?? null, updatedAt: FieldValue.serverTimestamp() });
    auditInTransaction(tx, actor, 'product.delete', 'product', id);
  });
}

export async function restoreDeleted(id: string, actor: AuthUser): Promise<ProductView> {
  const ref = products.doc(id);
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists || !snap.data()?.deletedAt) throw notFound('Deleted piece not found');
    const data = snap.data()!;
    if (data.collectionId) {
      const parent = await tx.get(collections.doc(data.collectionId));
      if (!parent.exists || parent.data()?.deletedAt) throw conflict('Restore the parent collection first.', 'COLLECTION_UNAVAILABLE');
    }
    // Published records restore as archived, never silently reopen sales.
    tx.update(ref, { status: data.previousStatus === 'draft' ? 'draft' : 'archived', deletedAt: null, deletedBy: null, archivedByCollectionId: null, updatedAt: FieldValue.serverTimestamp() });
    auditInTransaction(tx, actor, 'product.restore', 'product', id);
  });
  return get(id, true);
}

export async function listTrash(limit = 100, cursor?: string) {
  const page = await paginate<Product>(products.where('status', '==', 'deleted').orderBy('deletedAt', 'desc'), products, limit, cursor);
  return page;
}

/** Staff catalogue page: indexed status/collection filters and stable created-date cursor. */
export async function listStaffPage(limit: number, cursor?: string, collectionId?: string) {
  let query = products.where('status', 'in', ['draft','active','sold_out','archived']);
  if (collectionId) query = query.where('collectionId', '==', collectionId);
  const page = await paginate<Product>(query.orderBy('createdAt', 'desc'), products, limit, cursor);
  return { items: await decorate(page.items, true), nextCursor: page.nextCursor };
}
