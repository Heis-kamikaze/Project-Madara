import { db } from '../../config/firebase';
import { addressHash, eligible, normalizeCountry } from './order-map-data';
import { getPaidOrderPage, getStoredLocations, saveGeocode } from './order-map.service';
import { geocodingEnabled, geocodeOrder } from './geocoding';

/** Scan a rolling cursor, cap provider requests, and leave unmatched addresses unplotted.
 * No payment or order creation request waits for geocoding. Manual verification wins.
 */
export async function geocodePaidOrders() {
  if (!geocodingEnabled()) return { skipped:'not configured' };
  const state = db.collection('internalJobs').doc('orderGeocoding');
  // A short lease prevents overlapping scheduler invocations from billing twice.
  const lease = await db.runTransaction(async tx => {
    const snapshot = await tx.get(state); const data = snapshot.data();
    if (typeof data?.leaseUntil === 'number' && data.leaseUntil > Date.now()) return null;
    const leaseUntil = Date.now() + 120_000;
    tx.set(state,{ leaseUntil },{ merge:true });
    return { cursor: typeof data?.cursor === 'string' ? data.cursor : undefined, leaseUntil };
  });
  if (!lease) return { skipped:'already running' };
  let cursor = lease.cursor, attempted = 0, saved = 0, unmatched = 0;
  try {
    for (let pageNumber=0;pageNumber<5 && attempted<10;pageNumber++) {
      const page = await getPaidOrderPage(50,cursor);
      const candidates = page.orders.filter(eligible);
      const stored = await getStoredLocations(candidates.map(o=>o.id));
      let capped = false;
      for (const order of page.orders) {
        if (attempted>=10) { capped = true; break; }
        const country = normalizeCountry(order.shippingAddress?.country), prior = stored.get(order.id);
        if (eligible(order) && country && order.shippingAddress?.line1 && prior?.addressHash !== addressHash(order.shippingAddress)) {
          attempted++;
          const point = await geocodeOrder(order,country);
          if (await saveGeocode(order,point)) { if (point) saved++; else unmatched++; }
        }
        cursor = order.id;
      }
      if (capped) break;
      if (!page.nextCursor) { cursor = undefined; break; }
      cursor = page.nextCursor;
    }
    return { attempted,saved,unmatched };
  } finally {
    await db.runTransaction(async tx => {
      const snap = await tx.get(state);
      if (snap.data()?.leaseUntil === lease.leaseUntil) tx.set(state,{ cursor:cursor ?? null,leaseUntil:0 },{ merge:true });
    });
  }
}
