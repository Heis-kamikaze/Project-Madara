import { unavailable, notFound } from '../../lib/errors';
import { mapboxPoint, type Coordinates, type MapOrder } from './order-map-data';

export function geocodingEnabled() {
  return !!process.env.MAPBOX_GEOCODING_TOKEN && process.env.ORDER_MAP_GEOCODING_APPROVED === 'true';
}
async function query(kind: 'forward' | 'reverse', params: Record<string,string>): Promise<unknown> {
  if (!geocodingEnabled()) throw unavailable('Address lookup is not configured. Please enter your address manually.');
  const url = new URL(`https://api.mapbox.com/search/geocode/v6/${kind}`);
  for (const [key,value] of Object.entries({ ...params, permanent:'true', access_token:process.env.MAPBOX_GEOCODING_TOKEN! })) url.searchParams.set(key,value);
  // Do not log provider URLs, precise coordinates, addresses or access tokens.
  try {
    const response = await fetch(url,{ signal:AbortSignal.timeout(8000), redirect:'error' });
    if (!response.ok) throw new Error('Geocoder unavailable');
    return await response.json();
  } catch { throw unavailable('Address lookup is temporarily unavailable. Please try again or enter your address manually.'); }
}
export async function geocodeOrder(order: MapOrder,country: string): Promise<Coordinates | undefined> {
  const address = order.shippingAddress;
  const q = [address?.line1,address?.city,address?.state,address?.postalCode].filter(Boolean).join(', ');
  if (!address?.line1 || !q || q.length > 256 || q.split(/\s+/).length > 20 || q.includes(';')) return undefined;
  return mapboxPoint(await query('forward',{ q, country:country.toLowerCase(), types:'address', autocomplete:'false', limit:'1' }),country);
}
type Feature = { properties?: { feature_type?: string; name?: string; context?: Record<string,{ name?: string; address_number?: string; street_name?: string }> } };
/** Reverse lookups suggest nearby addresses, never verify shipping coordinates. */
export function parseReverseAddress(payload: unknown) {
  const features = (payload as { features?: Feature[] } | null)?.features;
  if (!Array.isArray(features)) return undefined;
  const p = features.find(f => f?.properties?.feature_type === 'address')?.properties;
  if (!p) return undefined;
  const c = p.context ?? {};
  const clean = (value: unknown,max:number) => typeof value === 'string' ? value.trim().slice(0,max) : '';
  const line1 = clean(p.name || c.address?.name || [c.address?.address_number,c.address?.street_name].filter(Boolean).join(' '),200);
  const city = clean(c.place?.name || c.locality?.name || c.district?.name,100);
  const state = clean(c.region?.name || c.district?.name,100);
  const country = clean(c.country?.name,100);
  const postalCode = clean(c.postcode?.name,20);
  return line1 && country ? { line1,city,state,country,postalCode } : undefined;
}
export async function reverseAddress(point: Coordinates) {
  const payload = await query('reverse',{ longitude:String(point.longitude),latitude:String(point.latitude),types:'address',limit:'1',language:'en' });
  const address = parseReverseAddress(payload);
  if (!address) throw notFound('No nearby street address was found. Please enter your delivery address manually.');
  return address;
}
