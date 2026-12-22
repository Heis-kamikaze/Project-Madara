import { createHash } from 'node:crypto';
import type { Address } from '../../types/models';

const codes = new Set('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'.split(' '))
const fold = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu, '')
const names = new Map<string, string>()
const english = new Intl.DisplayNames(['en'], { type: 'region' })
for (const code of codes) {
  const name = english.of(code)
  if (name) names.set(fold(name), code)
}
for (const [name, code] of Object.entries({ USA: 'US', 'United States of America': 'US', UK: 'GB', 'Great Britain': 'GB', England: 'GB', Scotland: 'GB', Wales: 'GB', 'Northern Ireland': 'GB', UAE: 'AE', 'South Korea': 'KR', 'North Korea': 'KP', Turkey: 'TR', CzechRepublic: 'CZ', 'Ivory Coast': 'CI', 'Cape Verde': 'CV', Swaziland: 'SZ', 'East Timor': 'TL', Kosovo: 'XK' })) names.set(fold(name), code)
export function normalizeCountry(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const code = value.trim().toUpperCase()
  return codes.has(code) ? code : names.get(fold(value))
}


export type MapOrder = { id: string; orderNumber?: string; status?: unknown; paymentStatus?: unknown; shippingAddress?: Partial<Address> };
export type Coordinates = { latitude: number; longitude: number };
export type StoredLocation = { addressHash: string; precision: 'rooftop' | 'verified' | 'unmatched'; latitude?: number; longitude?: number; source: 'mapbox' | 'manual'; updatedAt?: { toMillis(): number } };

export function eligible(order: Pick<MapOrder, 'paymentStatus' | 'status'>): boolean {
  return order.paymentStatus === 'paid' && ['paid','processing','shipped','delivered','needs_attention'].includes(String(order.status));
}
export function validCoordinates(lat: unknown, lon: unknown): boolean {
  return typeof lat === 'number' && Number.isFinite(lat) && Math.abs(lat) <= 90 && typeof lon === 'number' && Number.isFinite(lon) && Math.abs(lon) <= 180;
}
/** Fingerprint only address fields, never name/phone. Prevent stale pins after an address edit. */
export function addressHash(address: Partial<Address> | undefined): string {
  return createHash('sha256').update(JSON.stringify(['line1','line2','city','state','postalCode','country'].map(key => String(address?.[key as keyof Address] ?? '').trim().toLowerCase()))).digest('hex');
}
export function publicRegions(orders: Iterable<MapOrder>) {
  const counts = new Map<string, number>();
  let total = 0, unknownCountryCount = 0;
  for (const order of orders) {
    if (!eligible(order)) continue;
    total++;
    const country = normalizeCountry(order.shippingAddress?.country);
    if (!country) { unknownCountryCount++; continue; }
    counts.set(country, (counts.get(country) ?? 0) + 1);
  }
  return { data: Array.from(counts, ([country, count]) => ({ country, count })).sort((a,b) => a.country.localeCompare(b.country)), meta: { total, unknownCountryCount } };
}
export function staffPoint(order: MapOrder, location: StoredLocation | undefined) {
  const country = normalizeCountry(order.shippingAddress?.country);
  if (!eligible(order) || !country || !location || location.addressHash !== addressHash(order.shippingAddress) || !['rooftop','verified'].includes(location.precision) || !validCoordinates(location.latitude, location.longitude)) return undefined;
  return { id: order.id, orderNumber: typeof order.orderNumber === 'string' ? order.orderNumber : order.id, country, latitude: location.latitude!, longitude: location.longitude! };
}

/** Accept only an exact address match with a rooftop coordinate in the requested country. */
export function mapboxPoint(payload: unknown, country: string): Coordinates | undefined {
  if (!payload || typeof payload !== 'object') return undefined;
  const features = (payload as { features?: unknown }).features;
  if (!Array.isArray(features)) return undefined;
  for (const feature of features) {
    const p = feature?.properties;
    const coord = p?.coordinates;
    const match = p?.match_code;
    if (p?.feature_type !== 'address' || coord?.accuracy !== 'rooftop' || match?.confidence !== 'exact' || match?.address_number !== 'matched' || match?.street !== 'matched' || normalizeCountry(p?.context?.country?.country_code) !== country || !validCoordinates(coord.latitude, coord.longitude)) continue;
    return { latitude: coord.latitude, longitude: coord.longitude };
  }
  return undefined;
}
