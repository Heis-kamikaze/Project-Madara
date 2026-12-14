/** Run explicitly in a trusted server environment; no checkout dependency. */
import { db } from '../config/firebase';
import { addressHash, eligible, normalizeCountry } from '../modules/map/order-map-data';
import { getPaidOrderPage, getStoredLocations, saveGeocode } from '../modules/map/order-map.service';

import { geocodeOrder } from '../modules/map/geocoding';

const apply = process.argv.includes('--apply');
const retryUnmatched = process.argv.includes('--retry-unmatched');
const limitArg = process.argv.find(arg => arg.startsWith('--limit='));
const limit = limitArg ? Number(limitArg.slice(8)) : 100;
const token = process.env.MAPBOX_GEOCODING_TOKEN;

async function main() {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 10000) throw new Error('--limit must be 1–10000');
  if (apply && (!token || process.env.ORDER_MAP_GEOCODING_APPROVED !== 'true')) throw new Error('Set MAPBOX_GEOCODING_TOKEN and ORDER_MAP_GEOCODING_APPROVED=true after reviewing privacy and permanent storage terms.');
  let cursor: string | undefined;
  let candidates = 0, saved = 0, unmatched = 0, skipped = 0;
  do {
    const page = await getPaidOrderPage(100, cursor);
    const orders = page.orders.filter(eligible);
    const existing = await getStoredLocations(orders.map(order => order.id));
    for (const order of orders) {
      const country = normalizeCountry(order.shippingAddress?.country);
      const prior = existing.get(order.id);
      if (!country || !order.shippingAddress?.line1 || (prior?.addressHash === addressHash(order.shippingAddress) && (prior.precision !== 'unmatched' || !retryUnmatched))) { skipped++; continue; }
      if (candidates >= limit) break;
      candidates++;
      if (!apply) continue;
      const point = await geocodeOrder(order, country);
      if (await saveGeocode(order, point)) { if (point) saved++; else unmatched++; }
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    cursor = page.nextCursor ?? undefined;
  } while (cursor && candidates < limit);
  console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', candidates, saved, unmatched, skipped, capped: candidates === limit }));
}
main().catch(error => {
  const message = error instanceof Error ? error.message : '';
  console.error(/^(--limit|Set MAPBOX|Geocoding )/.test(message) ? message : 'Order geocoding failed; check server configuration and Firestore access.');
  process.exitCode = 1;
}).finally(() => db.terminate());
