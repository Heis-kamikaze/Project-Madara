import { useAuth } from '../auth/useAuth'
import { api } from '../lib/api'
import type { Collection, CollectionPiece } from '../types/api'
import { useApiMutation, useGet, usePaged } from './query'

export type CollectionFilters = {
  status?: 'draft' | 'active' | 'archived' | 'all'
  releaseFrom?: string
  releaseTo?: string
  sort?: 'release' | 'created' | 'title'
  order?: 'asc' | 'desc'
}

export function useCollections(filters: CollectionFilters = {}) {
  const { me, firebaseUser, status } = useAuth()
  const staff = !!me?.permissions.includes('collections:write')
  return useGet<Collection[]>(['collections', staff ? firebaseUser?.uid : 'public'], '/collections', { ...filters, publicOnly: !staff }, { enabled: status !== 'loading' })
}

export function useCollection(idOrSlug: string | undefined) {
  const { me, firebaseUser, status } = useAuth()
  const staff = !!me?.permissions.includes('collections:write')
  return useGet<{ collection: Collection; pieces: CollectionPiece[] }>(['collection', staff ? firebaseUser?.uid : 'public', idOrSlug], `/collections/${idOrSlug}`, { publicOnly: !staff }, { enabled: !!idOrSlug && status !== 'loading' })
}

export type CollectionInput = {
  title: string
  slug?: string
  story: string
  coverImageUrl: string | null
  availableFrom: string | null
  availableUntil: string | null
}

export type CollectionUpdate = Partial<CollectionInput> & { restore?: boolean; restoreLegacyPieces?: boolean }

const refresh = [['catalog-trash'], ['collections'], ['collection'], ['products'], ['product']]

export const useCreateCollection = () =>
  useApiMutation((body: CollectionInput) => api.post<Collection>('/collections', body), refresh)

export const useUpdateCollection = () =>
  useApiMutation((v: { id: string; patch: CollectionUpdate }) => api.patch<Collection>(`/collections/${v.id}`, v.patch), refresh)

export const usePublishCollection = () =>
  useApiMutation((id: string) => api.post<Collection>(`/collections/${id}/publish`), refresh)

export const useArchiveCollection = () =>
  useApiMutation((id: string) => api.post<Collection>(`/collections/${id}/archive`), refresh)

export const useDeleteCollection = () =>
  useApiMutation((id: string) => api.del<{ deleted: boolean }>(`/collections/${id}`), [...refresh, ['site']])

export function useStaffCollections() {
  const { me, firebaseUser, status } = useAuth()
  return usePaged<Collection>(['collections', firebaseUser?.uid, 'staff-page'], '/collections/_page', { limit: 50 }, status === 'signedIn' && !!me?.permissions.includes('collections:write'))
}
