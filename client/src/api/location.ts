import { request } from '../lib/api'
import type { AddressDraft } from '../lib/address'
export type LocatedAddress = Pick<AddressDraft, 'line1' | 'city' | 'state' | 'country' | 'postalCode'>
export async function reverseLocation(latitude: number, longitude: number, signal?: AbortSignal): Promise<LocatedAddress> {
  const result = await request<LocatedAddress>('/users/me/location-address', { method: 'POST', body: { latitude, longitude }, cache: 'no-store', signal })
  const address = result.data
  if (!address || !(['line1','city','state','country','postalCode'] as const).every(k => typeof address[k] === 'string') || !address.line1.trim() || !address.country.trim()) throw new Error('No usable nearby address was returned. Please enter your delivery address manually.')
  return address
}
