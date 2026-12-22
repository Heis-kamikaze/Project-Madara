import { useAuditLogs } from '../../api/admin'
import ErrorMessage from '../../components/ui/ErrorMessage'
import LoadMore from '../../components/ui/LoadMore'
import { TableSkeletonRows } from '../../components/ui/Loading'
import { usePageTitle } from '../../hooks/usePageTitle'
import { formatDate } from '../../lib/format'

export default function AdminAuditPage() {
  usePageTitle('Audit log · Admin')
  const logs = useAuditLogs()
  return (
    <div>
      <h1 data-anim="content">Audit log</h1>
      {logs.isLoading ? <span role="status" className="sr-only">Loading records</span> : null}
      <ErrorMessage error={logs.error} />
      <div className="atelier-table-scroll" role="region" aria-label="Audit log table" tabIndex={0}>
      <table className="admin-responsive-table" role="table">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">When</th>
            <th role="columnheader" scope="col">Who</th>
            <th role="columnheader" scope="col">Action</th>
            <th role="columnheader" scope="col">On</th>
          </tr>
        </thead>
        <tbody role="rowgroup" data-anim="content-list">
          {logs.isLoading ? <TableSkeletonRows columns={4} labels={['When', 'Who', 'Action', 'On']} /> : null}
          {logs.items.map((l) => (
            <tr role="row" key={l.id}>
              <td role="cell" data-label="When"><div className="admin-cell-value">{formatDate(l.createdAt, true)}</div></td>
              <td role="cell" data-label="Who"><div className="admin-cell-value">
                {l.actorEmail ?? l.actorUid ?? 'system'}
                {l.actorRole ? ` (${l.actorRole})` : ''}
              </div></td>
              <td role="cell" data-label="Action"><div className="admin-cell-value">{l.action}</div></td>
              <td role="cell" data-label="On"><div className="admin-cell-value">
                {l.entity} <code>{l.entityId}</code>
              </div></td>
            </tr>
          ))}
        </tbody>
      </table>
      {!logs.isLoading && !logs.error && logs.items.length===0 && <p className="admin-empty">No records found.</p>}
      </div>
      <LoadMore hasNextPage={!!logs.hasNextPage} isFetchingNextPage={logs.isFetchingNextPage} onClick={() => void logs.fetchNextPage()} />
    </div>
  )
}
