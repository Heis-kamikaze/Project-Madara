import { atelierConfirm } from '../../lib/atelierConfirm'
import AtelierSelect from '../../components/ui/AtelierSelect'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApiMutation } from '../../api/query'
import { api } from '../../lib/api'
import { validCoordinates } from '../../lib/orderMap'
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
  paid: ['processing', 'refunded'],
  processing: ['shipped', 'refunded'],
  shipped: ['delivered', 'refunded'],
  delivered: ['refunded'],
  needs_attention: ['refunded'],
  cancelled: [],
  refunded: [],
}

const STATUSES: OrderStatus[] = ['pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'needs_attention', 'cancelled', 'refunded']

function VerifiedLocation({ id }: { id: string }) {
  const [lat,setLat]=useState(''), [lon,setLon]=useState(''), [saved,setSaved]=useState(false)
  const update=useApiMutation((point:{latitude:number;longitude:number})=>api.put<{saved:boolean}>(`/map/orders/points/${encodeURIComponent(id)}`,point),[['order-map-private']], 'Verified location saved')
  const valid=!!lat.trim()&&!!lon.trim()&&validCoordinates(Number(lat),Number(lon))
  return <div className="mt-4 border-t border-line pt-4 space-y-3"><h3 className="font-serif text-lg">Verified purchase location</h3><p className="text-sm text-ink-soft">Enter independently verified shipping coordinates. This information is staff-only.</p><div className="grid gap-3 sm:grid-cols-2"><label>Latitude<input type="number" min="-90" max="90" step="any" value={lat} onChange={e=>{setLat(e.target.value);setSaved(false)}}/></label><label>Longitude<input type="number" min="-180" max="180" step="any" value={lon} onChange={e=>{setLon(e.target.value);setSaved(false)}}/></label></div><button type="button" className="btn btn-outline" disabled={!valid||update.isPending} onClick={async()=>{if(!valid||!await atelierConfirm('Save these independently verified shipping coordinates?'))return;try{await update.mutateAsync({latitude:Number(lat),longitude:Number(lon)});setSaved(true)}catch{/* error shown below */}}}>{update.isPending?'Saving…':'Save verified location'}</button>{saved&&<p role="status">Location saved. Refresh the private World view to see the pin.</p>}<ErrorMessage error={update.error}/></div>
}

function OrderRow({ order }: { order: Order }) {
  const { can } = useAuth()
  const update = useUpdateOrderStatus()
  const [note, setNote] = useState('')
  const [restock, setRestock] = useState(false)
  const a = order.shippingAddress

  return (
    <li>
      <details>
        <summary className="admin-record-summary">
          <span className="admin-summary-main"><strong>{order.orderNumber}</strong><span>{order.userEmail ?? order.userId} · {formatDate(order.createdAt)}</span></span><span className="admin-summary-side"><strong>{formatNaira(order.totalNgn)}</strong><StatusBadge status={order.status}/></span>
        </summary>
        <ul data-anim="content-list">
          {order.items.map((i) => (
            <li key={`${i.productId}:${i.size ?? ''}`}>
              {i.title}
              {i.size ? ` (${i.size})` : ''} × {i.quantity} — {formatNaira(i.unitPriceNgn * i.quantity)}
            </li>
          ))}
        </ul>
        {a ? <address>
          {a.fullName ? `${a.fullName}, ` : ''}
          {a.line1}
          {a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state}, {a.country} {a.phone ? `· ${a.phone}` : ''}
        </address> : <p>No shipping address recorded.</p>}
        {can('authenticity:manage') && order.paymentStatus === 'paid' && ['paid', 'processing', 'shipped', 'delivered'].includes(order.status) ? <p><Link to={`/admin/piece-map?orderId=${encodeURIComponent(order.id)}`} className="underline">Assign a physical QR to this order</Link></p> : null}
        {order.notes ? <p>Customer note: {order.notes}</p> : null}
        <p>
          Payment: {order.paymentStatus}
          {order.paymentReference ? ` · ${order.paymentReference}` : ''}
          {order.paymentProviderStatus ? ` · Paystack: ${order.paymentProviderStatus}` : ''}
        </p>
        {order.duplicatePaymentReferences?.length ? <p role="alert">Additional successful payment references require manual reconciliation in Paystack: {order.duplicatePaymentReferences.join(', ')}</p> : null}
        {order.status === 'needs_attention' ? <p role="alert">Payment received but the order could not be fulfilled automatically. Review the payment or request a provider refund.</p> : null}
        {order.refundStatus && <p role="status">Refund: {humanize(order.refundStatus)} · {order.refundReference}</p>}
        {order.refundRestockIssue && <p role="alert">{order.refundRestockIssue}</p>}
        {can('orders:write') && NEXT[order.status].length > 0 ? (
          <div>
            <input aria-label="Note (optional)" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
            {NEXT[order.status].includes('refunded') && !order.refundReference && <label><input type="checkbox" checked={restock} onChange={e => setRestock(e.target.checked)} /> Restock only if physically returned or never shipped</label>}
            {NEXT[order.status].filter(s => !order.refundReference || s === 'refunded').map((s) => (
              <button
                key={s}
                type="button"
                disabled={update.isPending}
                onClick={async () => {
                  if ((s === 'cancelled' || s === 'refunded') && !await atelierConfirm(s === 'refunded' ? 'Request a full refund through Paystack? This freezes fulfilment while the provider processes it.' : `Mark this order as ${s}?`)) return
                  update.mutate({ id: order.id, status: s, note: note.trim() || undefined, ...(s === 'refunded' ? { restock: order.refundRestock ?? restock } : {}) })
                }}
              >
                {update.isPending ? <PendingLabel label="Updating order">{s === 'refunded' ? 'Request / refresh refund' : `Mark ${humanize(s).toLowerCase()}`}</PendingLabel> : <>{s === 'refunded' ? 'Request / refresh refund' : `Mark ${humanize(s).toLowerCase()}`}</>}
              </button>
            ))}
          </div>
        ) : null}
        {can('orders:write') && order.paymentStatus==='paid' && ['paid','processing','shipped','delivered','needs_attention'].includes(order.status) && <VerifiedLocation key={order.id} id={order.id}/>}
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
      {orders.isLoading ? <Loading variant="admin-records" /> : null}
      <ErrorMessage error={orders.error} />
      <ul data-anim="content-list">
        {orders.items.map((o) => (
          <OrderRow key={o.id} order={o} />
        ))}
      </ul>
      {!orders.isLoading && !orders.error && orders.items.length === 0 ? <p>No orders found.</p> : null}
      <LoadMore hasNextPage={!!orders.hasNextPage} isFetchingNextPage={orders.isFetchingNextPage} onClick={() => void orders.fetchNextPage()} />
    </div>
  )
}
