import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { api, request } from '../lib/api'
import type { OrderMapRegion } from '../lib/orderMap'
import { useApiMutation } from './query'

export type PieceCode = { id: string; title: string; productId: string | null; status: 'claimed' | 'unclaimed'; claimedAt: string | null; ownerUid: string | null; orderId: string | null }
export type PieceSummary = { confirmed: number; unconfirmed: number; regions: OrderMapRegion[] }
const privateOptions = { staleTime: 0, gcTime: 0, retry: false, refetchOnWindowFocus: 'always' as const, refetchOnReconnect: 'always' as const, refetchInterval: 60_000 }
export const usePieceSummary = (uid: string) => useQuery({
  ...privateOptions, queryKey: ['piece-map-private', uid, 'summary'], enabled: !!uid,
  queryFn: ({ signal }) => request<PieceSummary>('/map/pieces/summary', { signal, cache: 'no-store' }),
})
export const usePieceCodes = (uid: string, status: PieceCode['status']) => useInfiniteQuery({
  ...privateOptions, queryKey: ['piece-map-private', uid, 'codes', status], enabled: !!uid,
  initialPageParam: undefined as string | undefined,
  queryFn: ({ signal, pageParam }) => request<PieceCode[]>('/map/pieces/codes', { signal, cache: 'no-store', query: { status, limit: 50, cursor: pageParam } }),
  getNextPageParam: (page) => typeof page.meta?.nextCursor === 'string' && page.meta.nextCursor ? page.meta.nextCursor : undefined,
})
export const useAssignPiece = () => useApiMutation((input: { code: string; orderId: string }) => api.put<{ assigned: boolean }>(`/map/pieces/codes/${encodeURIComponent(input.code)}/assignment`, { orderId: input.orderId }), [['piece-map-private'], ['authenticity']], 'Piece assigned to purchaser')
