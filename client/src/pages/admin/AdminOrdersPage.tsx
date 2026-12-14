import { atelierConfirm } from '../../lib/atelierConfirm'
import AtelierSelect from '../../components/ui/AtelierSelect'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAllOrders, useUpdateOrderStatus, type StaffOrderStatus } from '../../api/orders'
import { useAuth } from '../../auth/useAuth'
import ErrorMessage from '../../components/ui/ErrorMessage'
import LoadMore from '../../components/ui/LoadMore'
import Loading, { PendingLabel } from '../../components/ui/Loading'
import StatusBadge from '../../components/ui/StatusBadge'
import { usePageTitle } from '../../hooks/usePageTitle'
import { formatDate, formatNaira, humanize } from '../../lib/format'
import type { Order, OrderStatus } from '../../types/api'

const NEXT: Record<OrderStatus, StaffOrderStatus[]> = {
  pending_payment: ['cancelled'],
  paid: ['processing', 'cancelled', 'refunded'],
  processing: ['shipped', 'cancelled', 'refunded'],
  shipped: ['delivered', 'refunded'],
  delivered: ['refunded'],
  needs_attention: ['processing', 'cancelled', 'refunded'],
  cancelled: [],
  refunded: [],
}

const STATUSES: OrderStatus[] = ['pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'needs_attention', 'cancelled', 'refunded']

function OrderRow({ order }: { order: Order }) {
  const { can } = useAuth()
  const update = useUpdateOrderStatus()
  const [note, setNote] = useState('')
  const a = order.shippingAddress

  return (
    <li>
      <details>
        <summary>
          {order.orderNumber} · {order.userEmail ?? order.userId} · {formatNaira(order.totalNgn)} · <StatusBadge status={order.status} /> · {formatDate(order.createdAt)}
        </summary>
        <ul data-anim="content-list">
          {order.items.map((i) => (
            <li key={`${i.productId}:${i.size ?? ''}`}>
              {i.title}
              {i.size ? ` (${i.size})` : ''} × {i.quantity} — {formatNaira(i.unitPriceNgn * i.quantity)}
            </li>
          ))}
        </ul>
        <address>
          {a.fullName ? `${a.fullName}, ` : ''}
          {a.line1}
          {a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state}, {a.country} {a.phone ? `· ${a.phone}` : ''}
        </address>
        {can('authenticity:manage') && order.paymentStatus === 'paid' && ['paid', 'processing', 'shipped', 'delivered'].includes(order.status) ? <p><Link to={`/admin/piece-map?orderId=${encodeURIComponent(order.id)}`} className="underline">Assign a physical QR to this order</Link></p> : null}
        {order.notes ? <p>Customer note: {order.notes}</p> : null}
        <p>
          Payment: {order.paymentStatus}
          {order.paymentReference ? ` · ${order.paymentReference}` : ''}
          {order.paymentProviderStatus ? ` · Paystack: ${order.paymentProviderStatus}` : ''}
        </p>
        {order.duplicatePaymentReferences?.length ? <p role="alert">Additional successful payment references require manual reconciliation in Paystack: {order.duplicatePaymentReferences.join(', ')}</p> : null}
        {order.status === 'needs_attention' ? <p role="alert">Payment received but the order could not be fulfilled automatically. Resolve it or refund it from the Paystack dashboard, then update the status.</p> : null}
        {can('orders:write') && NEXT[order.status].length > 0 ? (
          <div>
            <input aria-label="Note (optional)" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
            {NEXT[order.status].map((s) => (
              <button
                key={s}
                type="button"
                disabled={update.isPending}
                onClick={async () => {
                  if ((s === 'cancelled' || s === 'refunded') && !await atelierConfirm(`Mark this order as ${s}?`)) return
                  update.mutate({ id: order.id, status: s, note: note.trim() || undefined })
                }}
              >
                {update.isPending ? <PendingLabel label="Updating order">Mark {humanize(s).toLowerCase()}</PendingLabel> : <>Mark {humanize(s).toLowerCase()}</>}
              </button>
            ))}
          </div>
        ) : null}
        <ErrorMessage error={update.error} />
      </details>
    </li>
  )
}

export default function AdminOrdersPage() {
  usePageTitle('Orders · Admin')
  const [status, setStatus] = useState<OrderStatus | ''>('')
  const orders = useAllOrders(status || undefined)

  return (
    <div>
      <h1 data-anim="content">Orders</h1>
      <label>
        <span>Status</span>
        <AtelierSelect value={status} onValueChange={(value) => setStatus(value as OrderStatus | '')}>
          <option value="">All</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {humanize(s)}
            </option>
          ))}
        </AtelierSelect>
      </label>
      {orders.isLoading ? <Loading variant="rows" /> : null}
      <ErrorMessage error={orders.error} />
      <ul data-anim="content-list">
        {orders.items.map((o) => (
          <OrderRow key={o.id} order={o} />
        ))}
      </ul>
      {!orders.isLoading && orders.items.length === 0 ? <p>No orders found.</p> : null}
      <LoadMore hasNextPage={!!orders.hasNextPage} isFetchingNextPage={orders.isFetchingNextPage} onClick={() => void orders.fetchNextPage()} />
    </div>
  )
}
