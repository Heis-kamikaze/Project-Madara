import { useAuth } from '../auth/useAuth'
import { api } from '../lib/api'
import type { Product, ProductStatus } from '../types/api'
import { useApiMutation, useGet, usePaged } from './query'

export type ProductFilters = {
  collectionId?: string
  status?: ProductStatus | 'all'
  minPrice?: number
  maxPrice?: number
  releasedFrom?: string
  releasedTo?: string
  q?: string
  sort?: 'price' | 'date' | 'release'
  order?: 'asc' | 'desc'
  limit?: number
}

export function useProducts(filters: ProductFilters = {}, enabled = true) {
  const { me, firebaseUser, status } = useAuth()
  const staff = !!me?.permissions.includes('products:write')
  return useGet<Product[]>(['products', staff ? firebaseUser?.uid : 'public'], '/products', { ...filters, publicOnly: !staff }, { enabled: enabled && status !== 'loading' })
}

export function useProduct(idOrSlug: string | undefined) {
  const { me, firebaseUser, status } = useAuth()
  const staff = !!me?.permissions.includes('products:write')
  return useGet<Product>(['product', staff ? firebaseUser?.uid : 'public', idOrSlug], `/products/${idOrSlug}`, { publicOnly: !staff }, { enabled: !!idOrSlug && status !== 'loading' })
}

export type ProductInput = {
  collectionId: string | null
  title: string
  slug?: string
  story: string
  priceNgn: number
  colorName: string
  colorHex: string | null
  sizes: string[]
  imageUrls: string[]
  stock: number
  status: 'draft' | 'active' | 'archived'
  releaseAt: string | null
}

const refresh = [['catalog-trash'], ['products'], ['product'], ['collection']]

export const useCreateProduct = () => useApiMutation((body: ProductInput) => api.post<Product>('/products', body), refresh)

export const useUpdateProduct = () =>
  useApiMutation((v: { id: string; patch: Partial<ProductInput> }) => api.patch<Product>(`/products/${v.id}`, v.patch), refresh)

export const useDeleteProduct = () =>
  useApiMutation((id: string) => api.del<{ deleted: boolean }>(`/products/${id}`), refresh)

export function useStaffProducts(collectionId?: string) {
  const { me, firebaseUser, status } = useAuth()
  return usePaged<Product>(['products', firebaseUser?.uid, 'staff-page'], '/products/_page', { limit: 50, collectionId }, status === 'signedIn' && !!me?.permissions.includes('products:write'))
}
