import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { api, ApiError, type Query } from '../lib/api'
import type { ApiEnvelope } from '../types/api'

interface GetOptions {
  enabled?: boolean
  refetchInterval?: number | false
  refetchIntervalInBackground?: boolean
  refetchOnWindowFocus?: boolean
  staleTime?: number
  refetchOnMount?: boolean | 'always'
}

/** GET → returns just `data`. */
export function useGet<T>(key: QueryKey, path: string, query?: Query, options: GetOptions = {}) {
  return useQuery({
    queryKey: [...key, query ?? null],
    queryFn: ({ signal }) => api.get<T>(path, query, signal),
    select: (res) => res.data,
    ...options,
  })
}

/** GET → returns `{ data, meta }` (use when you need meta such as totals). */
export function useGetEnvelope<T>(key: QueryKey, path: string, query?: Query, options: GetOptions = {}) {
  return useQuery({
    queryKey: [...key, query ?? null],
    queryFn: ({ signal }) => api.get<T>(path, query, signal),
    ...options,
  })
}

/** Cursor-paginated list. `items` is every page flattened; call `fetchNextPage()` for "Load more". */
export function usePaged<T>(key: QueryKey, path: string, query: Query = {}, enabled = true) {
  const q = useInfiniteQuery({
    queryKey: [...key, query],
    enabled,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const page = await api.get<T[]>(path, { ...query, cursor: pageParam }, signal)
      if (!Array.isArray(page.data)) throw new ApiError(200, 'INVALID_RESPONSE', 'The server returned an invalid list. Please try again.')
      return page
    },
    getNextPageParam: (last) => (typeof last.meta?.nextCursor === 'string' && last.meta.nextCursor ? last.meta.nextCursor : undefined),
  })
  return { ...q, items: q.data?.pages.flatMap((page) => page.data) ?? [] }
}

/** Mutation that refreshes the listed query keys on success. */
export function useApiMutation<TInput, TOutput>(
  fn: (input: TInput) => Promise<ApiEnvelope<TOutput>>,
  invalidate: QueryKey[] = [],
  toast: string | false = 'Changes saved',
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    meta: { toast },
    onSuccess: async () => {
      const affectsStats = invalidate.some((key) => ['orders', 'products', 'collections', 'consultations', 'support', 'users'].includes(String(key[0])))
      const keys = affectsStats ? [...invalidate, ['admin', 'stats']] : invalidate
      await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })))
    },
  })
}
