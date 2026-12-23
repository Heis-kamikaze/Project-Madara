import LoadMore from '../../components/ui/LoadMore'
import CatalogTrash from '../../components/ui/CatalogTrash'
import { useAuth } from '../../auth/useAuth'
import '../../styles/admin-actions.css'
import { DeleteAction } from '../../components/ui/AdminRecord'
import { atelierConfirm } from '../../lib/atelierConfirm'
import { Link } from 'react-router-dom'
import { useArchiveCollection, useStaffCollections, useDeleteCollection, usePublishCollection, useUpdateCollection } from '../../api/collections'
import ErrorMessage from '../../components/ui/ErrorMessage'
import { TableSkeletonRows } from '../../components/ui/Loading'
import StatusBadge from '../../components/ui/StatusBadge'
import { usePageTitle } from '../../hooks/usePageTitle'
import { formatDate } from '../../lib/format'

export default function AdminCollectionsPage() {
  usePageTitle('Collections · Admin')
  const page = useStaffCollections()
  const { items: data, isLoading, error } = page
  const publish = usePublishCollection()
  const archive = useArchiveCollection()
  const remove = useDeleteCollection()
  const restore = useUpdateCollection()
  const { me } = useAuth()
  const canDelete = me?.role === 'owner' || me?.role === 'admin'
  const pending = publish.isPending || archive.isPending || remove.isPending || restore.isPending

  return (
    <div>
      <h1 data-anim="content">Collections</h1>
      <p>
        <Link className="btn admin-primary" to="/admin/collections/new">New collection</Link>
      </p>
      {isLoading ? <span role="status" className="sr-only">Loading records</span> : null}
      <ErrorMessage error={error ?? publish.error ?? archive.error ?? remove.error ?? restore.error} />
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
              <td role="cell" data-label="Actions"><div className="admin-cell-value admin-row-actions">
                <Link className="admin-row-action" to={`/admin/collections/${c.id}`} aria-label={`Edit ${c.title}`}>Edit</Link>
                {c.status === 'draft' ? (
                  <>
                    <button type="button" className="admin-row-action" disabled={pending} onClick={() => publish.mutate(c.id)}>
                      Publish
                    </button>
                  </>
                ) : null}
                {c.status === 'active' ? (
                  <button type="button" className="admin-row-action" disabled={pending} onClick={async () => await atelierConfirm(`Archive "${c.title}" now? Its pieces will no longer be orderable.`) && archive.mutate(c.id)}>
                    Archive
                  </button>
                ) : null}
                {c.status === 'archived' ? (
                  c.availableUntil && new Date(c.availableUntil).getTime() <= Date.now() ? (
                    <Link className="admin-row-action" to={`/admin/collections/${c.id}#availability`} aria-label={`Restore ${c.title}: reschedule availability`}>Restore</Link>
                  ) : (
                    <button type="button" className="admin-row-action" disabled={pending} onClick={async () => {
                      if (await atelierConfirm(`Restore “${c.title}”? Pieces archived with this collection will return according to their stock. Older archived pieces without archive history can be reviewed and restored in Edit.`, { confirmLabel: 'Restore' })) restore.mutate({ id: c.id, patch: { restore: true } })
                    }}>Restore</button>
                  )
                ) : null}
                {canDelete && <DeleteAction name={c.title} pending={pending} onDelete={()=>remove.mutate(c.id)} detail="Moves this record to Recently deleted. Existing records and media are retained. Active reservations, authenticity codes or linked pieces may prevent deletion."/>}
              </div></td>
            </tr>
          ))}
        </tbody>
      </table>
      {!isLoading && !error && data?.length === 0 && <p className="admin-empty">No collections found.</p>}
      </div>
      <LoadMore hasNextPage={!!page.hasNextPage} isFetchingNextPage={page.isFetchingNextPage} onClick={() => void page.fetchNextPage()} />
      {canDelete && <CatalogTrash entity="collections" />}
    </div>
  )
}
