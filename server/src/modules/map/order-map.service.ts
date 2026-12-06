import { FieldPath } from 'firebase-admin/firestore';
import { db, FieldValue } from '../../config/firebase';
import { conflict, notFound } from '../../lib/errors';
import { addressHash, eligible, normalizeCountry, publicRegions, staffPoint, type Coordinates, type MapOrder, type StoredLocation } from './order-map-data';

const orders = db.collection('orders');
// Never add this data to an ordinary Order document or customer DTO.
const locations = db.collection('orderMapLocations');
const TTL_MS = 60_000;
let cache: { at: number; value: ReturnType<typeof publicRegions> } | undefined;
let loading: Promise<ReturnType<typeof publicRegions>> | undefined;

/** Project only country/status fields on the public path. Scan in bounded DB pages. */
async function collectRegions() {
  const counts = new Map<string, number>();
  let total = 0, unknownCountryCount = 0;
  let cursor: string | undefined;
  const query = orders.where('paymentStatus', '==', 'paid').orderBy(FieldPath.documentId()).select('paymentStatus','status','shippingAddress.country');
  for (;;) {
    const page = await (cursor ? query.startAfter(cursor) : query).limit(500).get();
    const batch = publicRegions(page.docs.map(doc => ({ ...doc.data(), id: doc.id })));
    total += batch.meta.total;
    unknownCountryCount += batch.meta.unknownCountryCount;
    for (const row of batch.data) counts.set(row.country, (counts.get(row.country) ?? 0) + row.count);
    if (page.size < 500) break;
    cursor = page.docs[page.docs.length - 1].id;
  }
  return { data: Array.from(counts, ([country,count]) => ({ country,count })).sort((a,b) => a.country.localeCompare(b.country)), meta: { total, unknownCountryCount } };
}
export async function getOrderRegions() {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.value;
  if (!loading) loading = collectRegions().then(value => { cache = { at: Date.now(), value }; return value; }).finally(() => { loading = undefined; });
  return loading;
}

/** Cursor refers to the last order scanned, even if that page yielded no pins. */
export async function getPaidOrderPage(limit: number, cursor?: string) {
  const query = orders.where('paymentStatus', '==', 'paid').orderBy(FieldPath.documentId()).select('status','paymentStatus','shippingAddress','orderNumber');
  const snap = await (cursor ? query.startAfter(cursor) : query).limit(limit + 1).get();
  const docs = snap.docs.slice(0, limit);
  return { orders: docs.map(doc => ({ ...doc.data(), id: doc.id } as MapOrder)), nextCursor: snap.size > limit ? docs[docs.length - 1].id : null };
}
export async function getStoredLocations(ids: string[]) {
  if (!ids.length) return new Map<string, StoredLocation>();
  const docs = await db.getAll(...ids.map(id => locations.doc(id)));
  return new Map(docs.filter(d => d.exists).map(d => [d.id, d.data() as StoredLocation]));
}
export async function getOrderPoints(limit: number, cursor?: string) {
  const page = await getPaidOrderPage(limit, cursor);
  const qualified = page.orders.filter(eligible);
  const stored = await getStoredLocations(qualified.map(o => o.id));
  const data = qualified.flatMap(order => { const point = staffPoint(order, stored.get(order.id)); return point ? [point] : []; });
  return { data, meta: { nextCursor: page.nextCursor, scannedEligibleCount: qualified.length, missingCoordinatesCount: qualified.length - data.length } };
}

/** Transaction prevents saving a result for an address that changed during geocoding. */
export async function saveGeocode(order: MapOrder, point: Coordinates | undefined): Promise<boolean> {
  const hash = addressHash(order.shippingAddress);
  return db.runTransaction(async tx => {
    const orderRef = orders.doc(order.id), locationRef = locations.doc(order.id);
    const current = await tx.get(orderRef), previous = await tx.get(locationRef);
    const row = current.data() as MapOrder | undefined;
    if (!row || !eligible(row) || addressHash(row.shippingAddress) !== hash) return false;
    const prior = previous.data() as StoredLocation | undefined;
    if (prior?.addressHash === hash && prior.precision === 'verified') return false;
    tx.set(locationRef, { addressHash: hash, source: 'mapbox', precision: point ? 'rooftop' : 'unmatched', ...(point ?? {}), updatedAt: FieldValue.serverTimestamp() });
    return true;
  });
}
export async function setVerifiedPoint(id: string, point: Coordinates) {
  await db.runTransaction(async tx => {
    const ref = orders.doc(id), snap = await tx.get(ref);
    if (!snap.exists) throw notFound('Order not found');
    const order = snap.data() as MapOrder;
    if (!eligible(order) || !normalizeCountry(order.shippingAddress?.country)) throw conflict('Order must be paid with a recognized shipping country');
    tx.set(locations.doc(id), { ...point, addressHash: addressHash(order.shippingAddress), source: 'manual', precision: 'verified', updatedAt: FieldValue.serverTimestamp() });
  });
}
