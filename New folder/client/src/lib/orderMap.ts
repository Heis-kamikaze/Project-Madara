import { countryAnchors, WORLD_HEIGHT, WORLD_WIDTH } from '../data/map/worldGeography'

export interface OrderMapRegion { country: string; count: number }
export interface OrderMapPoint { id: string; orderNumber: string; country: string; latitude: number; longitude: number }
export interface MapMarker {
  key: string
  country: string
  count: number
  latitude: number
  longitude: number
  orders?: readonly OrderMapPoint[]
}

const displayNames = new Intl.DisplayNames(['en'], { type: 'region' })
export const countryName = (country: string) => country === 'XK' ? 'Kosovo' : displayNames.of(country) ?? country
export const validCountry = (value: unknown): value is string => typeof value === 'string' && /^[A-Z]{2}$/.test(value) && Object.hasOwn(countryAnchors, value)
export const validCoordinates = (latitude: unknown, longitude: unknown): boolean =>
  typeof latitude === 'number' && Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 &&
  typeof longitude === 'number' && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180

export const project = (latitude: number, longitude: number) => ({ x: (longitude + 180) * WORLD_WIDTH / 360, y: (90 - latitude) * WORLD_HEIGHT / 180 })

export function countryMarkers(regions: readonly OrderMapRegion[]): MapMarker[] {
  const totals = new Map<string, number>()
  for (const region of regions) {
    if (!region || !validCountry(region.country) || !Number.isSafeInteger(region.count) || region.count <= 0) continue
    totals.set(region.country, (totals.get(region.country) ?? 0) + region.count)
  }
  return Array.from(totals, ([country, count]) => {
    const [latitude, longitude] = countryAnchors[country]
    return { key: country, country, count, latitude, longitude }
  }).sort((a, b) => b.count - a.count || a.country.localeCompare(b.country))
}

/** Only exact, identical coordinate pairs share a marker. No country-centroid fallback for staff. */
export function preciseMarkers(points: readonly OrderMapPoint[]): MapMarker[] {
  const groups = new Map<string, OrderMapPoint[]>()
  const seen = new Set<string>()
  for (const point of points) {
    if (!point || typeof point.id !== 'string' || !point.id || typeof point.orderNumber !== 'string' || seen.has(point.id) || !validCountry(point.country) || !validCoordinates(point.latitude, point.longitude)) continue
    seen.add(point.id)
    const key = `${point.latitude},${point.longitude}`
    const group = groups.get(key) ?? []
    group.push(point)
    groups.set(key, group)
  }
  return Array.from(groups, ([key, orders]) => ({ key, country: orders[0].country, count: orders.length, latitude: orders[0].latitude, longitude: orders[0].longitude, orders }))
}
