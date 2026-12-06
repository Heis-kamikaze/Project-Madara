import { useAdminStats } from '../../api/admin'
import { useAuth } from '../../auth/useAuth'
import ErrorMessage from '../../components/ui/ErrorMessage'
import Loading from '../../components/ui/Loading'
import { usePageTitle } from '../../hooks/usePageTitle'
import { formatNaira } from '../../lib/format'

const available = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const metric = (value: unknown) => available(value) ? value : 'Unavailable'

export default function AdminDashboardPage() {
  usePageTitle('Admin')
  const { can, me } = useAuth()
  const canSeeStats = can('analytics:read')
  const { data: s, isLoading, isFetching, error, refetch } = useAdminStats(canSeeStats)
  const values = [s?.orders?.revenueNgn, s?.orders?.total, s?.orders?.paid, s?.orders?.pendingPayment,
    s?.orders?.needsAttention, s?.pieces?.active, s?.pieces?.soldOut, s?.collections?.active,
    s?.collections?.archived, s?.consultations?.requested, s?.consultations?.confirmed,
    s?.support?.openConversations, s?.customers]
  const incomplete = values.some(value => !available(value))

  return (
    <div>
      <h1 data-anim="content">Overview</h1>
      {!canSeeStats ? <p>Welcome{me?.profile?.displayName ? `, ${me.profile.displayName}` : ''}. Use the menu to open the tools available to your role.</p> : null}
      {canSeeStats && isLoading ? <Loading variant="stats" /> : null}
      {canSeeStats && !isLoading ? (
        <>
          <button type="button" disabled={isFetching} onClick={() => void refetch()}>{isFetching ? 'Refreshing…' : 'Refresh statistics'}</button>
          <ErrorMessage error={error} />
          {error && s ? <p role="status">Showing previously loaded statistics. Refresh failed.</p> : null}
          {incomplete ? <p role="status">Some statistics are unavailable. Refresh to retry; if this persists, contact an administrator.</p> : null}
          <dl data-anim="content">
            <dt>Revenue (paid orders)</dt>
            <dd>{available(s?.orders?.revenueNgn) ? formatNaira(s.orders.revenueNgn) : 'Unavailable'}</dd>
            <dt>Orders</dt>
            <dd>{metric(s?.orders?.total)} total · {metric(s?.orders?.paid)} paid · {metric(s?.orders?.pendingPayment)} awaiting payment</dd>
            <dt>Orders needing attention</dt>
            <dd data-alert={available(s?.orders?.needsAttention) && s.orders.needsAttention > 0}>{metric(s?.orders?.needsAttention)}</dd>
            <dt>Pieces</dt>
            <dd>{metric(s?.pieces?.active)} available · {metric(s?.pieces?.soldOut)} sold out</dd>
            <dt>Collections</dt>
            <dd>{metric(s?.collections?.active)} current · {metric(s?.collections?.archived)} archived</dd>
            <dt>Consultations</dt>
            <dd>{metric(s?.consultations?.requested)} to confirm · {metric(s?.consultations?.confirmed)} scheduled</dd>
            <dt>Open support chats</dt>
            <dd>{metric(s?.support?.openConversations)}</dd>
            <dt>Customers</dt>
            <dd>{metric(s?.customers)}</dd>
          </dl>
        </>
      ) : null}
    </div>
  )
}
