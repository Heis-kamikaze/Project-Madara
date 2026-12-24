import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { ApiError } from './api'
import { notify } from './toast'

// Do not surface raw infrastructure messages, customer data or index URLs in global toasts.
const failure = (error: unknown) => error instanceof ApiError && error.status === 0 ? 'Check your connection and try again.' : error instanceof ApiError && error.status === 403 ? 'You do not have permission for this action.' : 'Please check the page for details and try again.'

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ 
    onError: (error, query) => {
      if (query.meta?.silentError || (error instanceof Error && error.name === 'AbortError')) return
      notify('error', 'Unable to load this information', failure(error), `query:${query.queryHash}`)
    },
  }),
  mutationCache: new MutationCache({
    onSuccess: (_data, _variables, _context, mutation) => {
      if (mutation.meta?.toast === false) return
      notify('success', typeof mutation.meta?.toast === 'string' ? mutation.meta.toast : 'Request completed')
    },
    onError: (error) => notify('error', 'Unable to complete this action', failure(error)),
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Client errors (400–499) will not succeed on retry; network/5xx errors get two retries.
      retry: (failures, error) => !(error instanceof ApiError && ((error.status >= 400 && error.status < 500) || ['INDEX_REQUIRED', 'INDEX_BUILDING', 'INVALID_RESPONSE'].includes(error.code))) && failures < 2,
    },
  },
})
