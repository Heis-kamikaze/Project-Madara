import { DeleteAction } from '../../components/ui/AdminRecord'
import { atelierConfirm } from '../../lib/atelierConfirm'
import { Link } from 'react-router-dom'
import { useArchiveCollection, useCollections, useDeleteCollection, usePublishCollection } from '../../api/collections'
import ErrorMessage from '../../components/ui/ErrorMessage'
import { TableSkeletonRows } from '../../components/ui/Loading'
import StatusBadge from '../../components/ui/StatusBadge'
import { usePageTitle } from '../../hooks/usePageTitle'
import { formatDate } from '../../lib/format'

export default function AdminCollectionsPage() {
  usePageTitle('Collections · Admin')
  const { data, isLoading, error } = useCollections({ status: 'all', sort: 'created', order: 'desc' })
  const publish = usePublishCollection()
  const archive = useArchiveCollection()
  const remove = useDeleteCollection()

  return (
    <div>
      <h1 data-anim="content">Collections</h1>
      <p>
        <Link className="btn admin-primary" to="/admin/collections/new">New collection</Link>
      </p>
      {isLoading ? <span role="status" className="sr-only">Loading records</span> : null}
      <ErrorMessage error={error ?? publish.error ?? archive.error ?? remove.error} />
      <div className="atelier-table-scroll" role="region" aria-label="Collections table" tabIndex={0}>
      <table className="admin-responsive-table" role="table">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">Title</th>
            <th role="columnheader" scope="col">Status</th>
            <th role="columnheader" scope="col">Window</th>
            <th role="columnheader" scope="col">Actions</th>
          </tr>
        </thead>
        <tbody role="rowgroup" data-anim="content-list">
          {isLoading ? <TableSkeletonRows columns={4} labels={['Title', 'Status', 'Window', 'Actions']} /> : null}
          {data?.map((c) => (
            <tr role="row" key={c.id}>
              <td role="cell" data-label="Title"><div className="admin-cell-value">
                <Link to={`/admin/collections/${c.id}`}>{c.title}</Link>
              </div></td>
              <td role="cell" data-label="Status"><div className="admin-cell-value">
                <StatusBadge status={c.status} />
                {c.archiveReason ? ` (${c.archiveReason.replace('_', ' ')})` : ''}
              </div></td>
              <td role="cell" data-label="Window"><div className="admin-cell-value">
                {formatDate(c.availableFrom)} to {formatDate(c.availableUntil)}
              </div></td>
              <td role="cell" data-label="Actions"><div className="admin-cell-value">
                {c.status === 'draft' ? (
                  <>
                    <button type="button" disabled={publish.isPending || archive.isPending || remove.isPending} onClick={() => publish.mutate(c.id)}>
                      Publish
                    </button>
                    <DeleteAction name={c.title} pending={remove.isPending || publish.isPending || archive.isPending} onDelete={()=>remove.mutate(c.id)} detail="Only drafts can be deleted. This cannot be undone."/>
                  </>
                ) : null}
                {c.status === 'active' ? (
                  <button type="button" disabled={publish.isPending || archive.isPending || remove.isPending} onClick={async () => await atelierConfirm(`Archive "${c.title}" now? Its pieces will no longer be orderable.`) && archive.mutate(c.id)}>
                    Archive
                  </button>
                ) : null}
              </div></td>
            </tr>
          ))}
        </tbody>
      </table>
      {!isLoading && !error && data?.length === 0 && <p className="admin-empty">No collections found.</p>}
      </div>
    </div>
  )
}
