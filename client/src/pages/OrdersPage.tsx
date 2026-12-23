import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { useMyOrders } from '../api/orders'
import ErrorMessage from '../components/ui/ErrorMessage'
import LoadMore from '../components/ui/LoadMore'
import Loading from '../components/ui/Loading'
import StatusBadge from '../components/ui/StatusBadge'
import { usePageTitle } from '../hooks/usePageTitle'
import { formatDate, formatNaira } from '../lib/format'

export default function OrdersPage() {
  usePageTitle('Orders')
  const orders = useMyOrders()
  const location = useLocation()
  const [params] = useSearchParams()
  // Older deployments sent Paystack callbacks to My orders.
  const reference = params.get('reference') || params.get('trxref')
  const createdOrderId = (location.state as { createdOrderId?: string } | null)?.createdOrderId
  if (reference) return <Navigate replace to={`/checkout/complete?reference=${encodeURIComponent(reference)}`} />
  return (
    <section className="pt-2 lg:mx-auto lg:max-w-2xl lg:pt-6">
      <div className="atelier-masthead"><p className="eyebrow">Membership</p><h1>My orders</h1></div>
      {createdOrderId ? <p role="status" className="mb-4 rounded-[2px] border border-line p-3 text-[12px]">Order created. <Link className="underline" to={`/account/orders/${createdOrderId}`}>Open your order</Link> to pay.</p> : null}
      {orders.isLoading ? <Loading variant="order-list" /> : null}
      <ErrorMessage error={orders.error} />
      {!orders.isLoading && orders.items.length === 0 ? (
        <p className="font-serif text-[15px] italic text-ink-soft">
          No orders yet. <Link to="/pieces" className="underline underline-offset-4">Browse singles</Link>
        </p>
      ) : null}
      <ul data-anim="content-list" className="divide-y divide-line">
        {orders.items.map((o) => (
          <li key={o.id}>
            <Link to={`/account/orders/${o.id}`} className="flex items-center justify-between gap-3 py-3.5">
              <div>
                <p className="text-[12.5px] font-semibold">{o.orderNumber}</p>
                <p className="mt-0.5 text-[10.5px] text-ink-faint">{formatDate(o.createdAt)}</p>
              </div>
              <div className="text-right">
                <p className="price text-[13px]">{formatNaira(o.totalNgn)}</p>
                <StatusBadge status={o.status} />
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <LoadMore hasNextPage={!!orders.hasNextPage} isFetchingNextPage={orders.isFetchingNextPage} onClick={() => void orders.fetchNextPage()} />
    </section>
  )
}
