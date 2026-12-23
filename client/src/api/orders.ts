import { api } from '../lib/api'
import { notify } from '../lib/toast'
import type { Address, InitializedPayment, Order, OrderStatus, PaymentVerification } from '../types/api'
import { useApiMutation, useGet, usePaged } from './query'

export type NewOrder = {
  requestId?: string
  items: { productId: string; quantity: number; size?: string; expectedUnitPriceNgn?: number }[]
  shippingAddress: Address
  notes?: string
}

export const useCreateOrder = () => useApiMutation((body: NewOrder) => api.post<Order>('/orders', body), [['orders'], ['order-map'], ['order-map-private'], ['products'], ['product'], ['collection'], ['collections']], 'Order created')

export const useMyOrders = (enabled = true) => usePaged<Order>(['orders', 'mine'], '/orders/mine', { limit: 20 }, enabled)

export const useOrder = (id: string | undefined) =>
  useGet<Order>(['orders', 'one', id], `/orders/${id}`, undefined, { enabled: !!id })

export const useCancelOrder = () => useApiMutation((id: string) => api.post<Order>(`/orders/${id}/cancel`), [['orders'], ['order-map'], ['order-map-private'], ['products'], ['product'], ['collection'], ['collections']], 'Order cancelled')

/** Starts a Paystack checkout. Redirect the browser to `authorizationUrl`. */
export const startPayment = async (orderId: string): Promise<InitializedPayment> => {
  try { return (await api.post<InitializedPayment>('/payments/initialize', { orderId })).data }
  catch (error) { notify('error', 'Unable to start payment', 'Your order is saved. Try again from the order page.'); throw error }
}

/** Confirms a payment with Paystack (via the API) after the customer returns from checkout. */
export const useVerifyPayment = (reference: string | null) =>
  useGet<PaymentVerification>(['payments', 'verify', reference], `/payments/verify/${encodeURIComponent(reference ?? '')}`, undefined, {
    enabled: !!reference,
    staleTime: 0,
    refetchOnMount: 'always',
  })

// ── Staff ──
export const useAllOrders = (status?: OrderStatus) => usePaged<Order>(['orders', 'all'], '/orders', { status, limit: 25 })

export type StaffOrderStatus = 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded'

export const useUpdateOrderStatus = () =>
  useApiMutation(
    (v: { id: string; status: StaffOrderStatus; note?: string; restock?: boolean }) =>
      api.patch<Order>(`/orders/${v.id}/status`, { status: v.status, note: v.note, restock: v.restock }),
    [['orders'], ['order-map'], ['order-map-private'], ['products'], ['product'], ['collection'], ['collections']],
  )
