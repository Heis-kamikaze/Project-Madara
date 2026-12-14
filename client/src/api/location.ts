import { request } from '../lib/api'
import type { AddressDraft } from '../lib/address'
export type LocatedAddress = Pick<AddressDraft, 'line1' | 'city' | 'state' | 'country' | 'postalCode'>
export async function reverseLocation(latitude: number, longitude: number, signal?: AbortSignal): Promise<LocatedAddress> {
  const result = await request<LocatedAddress>('/users/me/location-address', { method: 'POST', body: { latitude, longitude }, cache: 'no-store', signal })
  return result.data
}
