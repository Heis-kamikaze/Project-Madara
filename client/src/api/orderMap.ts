import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { request } from '../lib/api'
import type { OrderMapPoint, OrderMapRegion } from '../lib/orderMap'

/** Public contract: country codes and counts ONLY. Never request precise points here. */
export const useOrderMapRegions = () => useQuery({
  queryKey: ['order-map'],
  staleTime: 10_000,
  refetchInterval: 30_000,
  refetchOnMount: 'always',
  refetchOnWindowFocus: 'always',
  queryFn: ({ signal }) => request<OrderMapRegion[]>('/map/orders/regions', { signal, cache: 'no-store' }),
})

/** Server must independently require orders:read. Scope the short-lived cache to the signed-in UID. */
export const useOrderMapPoints = (uid: string) => useInfiniteQuery({
  queryKey: ['order-map-private', uid],
  enabled: !!uid,
  initialPageParam: undefined as string | undefined,
  queryFn: ({ signal, pageParam }) => request<OrderMapPoint[]>('/map/orders/points', { signal, cache: 'no-store', query: { limit: 250, cursor: pageParam } }),
  getNextPageParam: (page) => typeof page.meta?.nextCursor === 'string' && page.meta.nextCursor ? page.meta.nextCursor : undefined,
  staleTime: 0,
  gcTime: 0,
  retry: false,
  refetchInterval: 30_000,
  refetchOnWindowFocus: 'always',
  refetchOnReconnect: 'always',
})
