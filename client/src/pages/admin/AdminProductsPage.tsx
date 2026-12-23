import LoadMore from '../../components/ui/LoadMore'
import CatalogTrash from '../../components/ui/CatalogTrash'
import { useAuth } from '../../auth/useAuth'
import '../../styles/admin-actions.css'
import { atelierConfirm } from '../../lib/atelierConfirm'
import { DeleteAction } from '../../components/ui/AdminRecord'
import AtelierSelect from '../../components/ui/AtelierSelect'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCollections } from '../../api/collections'
import { useDeleteProduct, useStaffProducts, useUpdateProduct } from '../../api/products'
import ErrorMessage from '../../components/ui/ErrorMessage'
import Loading, { TableSkeletonRows } from '../../components/ui/Loading'
import StatusBadge from '../../components/ui/StatusBadge'
import { usePageTitle } from '../../hooks/usePageTitle'
import { formatNaira } from '../../lib/format'

export default function AdminProductsPage() {
  usePageTitle('Pieces · Admin')
  const [collectionId, setCollectionId] = useState('')
  const collections = useCollections({ status: 'all' })
  const page = useStaffProducts(collectionId || undefined)
  const { items: data, isLoading, error } = page
  const remove = useDeleteProduct()
  const update = useUpdateProduct()
  const { me } = useAuth()
  const canDelete = me?.role === 'owner' || me?.role === 'admin'
  const pending = remove.isPending || update.isPending

  return (
    <div>
      <h1 data-anim="content">Pieces</h1>
      <p>
        <Link className="btn admin-primary" to="/admin/pieces/new">New piece</Link>
      </p>
      <label>
        <span>Collection</span>
        <AtelierSelect disabled={collections.isLoading} value={collectionId} onValueChange={(value) => setCollectionId(value)}>
          <option value="">All</option>
          {collections.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </AtelierSelect>
      </label>
        {collections.isLoading ? <Loading variant="inline" label="Loading collections" /> : null}
        <ErrorMessage error={collections.error} />
      {isLoading ? <span role="status" className="sr-only">Loading records</span> : null}
      <ErrorMessage error={error ?? remove.error ?? update.error} />
      <div className="atelier-table-scroll" role="region" aria-label="Pieces table" tabIndex={0}>
      <table className="admin-responsive-table" role="table">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">Piece</th>
            <th role="columnheader" scope="col">Collection</th>
            <th role="columnheader" scope="col">Price</th>
            <th role="columnheader" scope="col">Stock</th>
            <th role="columnheader" scope="col">Status</th>
            <th role="columnheader" scope="col">Actions</th>
          </tr>
        </thead>
        <tbody role="rowgroup" data-anim="content-list">
          {isLoading ? <TableSkeletonRows columns={6} labels={['Piece', 'Collection', 'Price', 'Stock', 'Status', 'Actions']} /> : null}
          {data?.map((p) => (
            <tr role="row" key={p.id}>
              <td role="cell" data-label="Piece"><div className="admin-cell-value">
                <Link to={`/admin/pieces/${p.id}`}>{p.title}</Link>
              </div></td>
              <td role="cell" data-label="Collection"><div className="admin-cell-value">{p.collection?.title ?? '—'}</div></td>
              <td role="cell" data-label="Price"><div className="admin-cell-value">{formatNaira(p.priceNgn)}</div></td>
              <td role="cell" data-label="Stock"><div className="admin-cell-value">{p.stock}{p.reservedStock ? ` (${p.reservedStock} reserved)` : ''}</div></td>
              <td role="cell" data-label="Status"><div className="admin-cell-value">
                <StatusBadge status={p.status} />
              </div></td>
              <td role="cell" data-label="Actions"><div className="admin-cell-value admin-row-actions">
                <Link className="admin-row-action" to={`/admin/pieces/${p.id}`} aria-label={`Edit ${p.title}`}>Edit</Link>
                {p.status === 'draft' ? (
                  <button type="button" className="admin-row-action" disabled={pending} onClick={async () => {
                    const detail = p.stock === 0 ? 'With no stock, it will appear as sold out.' : 'It will be visible according to its collection and availability.'
                    if (await atelierConfirm(`Publish “${p.title}”? ${detail}`, { confirmLabel: 'Publish' })) update.mutate({ id: p.id, patch: { status: 'active' } })
                  }}>Publish</button>
                ) : null}
                {p.status === 'active' || p.status === 'sold_out' ? (
                  <button type="button" className="admin-row-action" disabled={pending} onClick={async () => {
                    if (await atelierConfirm(`Archive “${p.title}”? This piece will no longer be orderable.`, { confirmLabel: 'Archive' })) update.mutate({ id: p.id, patch: { status: 'archived' } })
                  }}>Archive</button>
                ) : null}
                {p.status === 'archived' ? (
                  <button type="button" className="admin-row-action" disabled={pending} onClick={async () => {
                    const detail = p.stock === 0 ? 'It will return as sold out until stock is added.' : 'It will return according to its collection and availability.'
                    if (await atelierConfirm(`Restore “${p.title}”? ${detail}`, { confirmLabel: 'Restore' })) update.mutate({ id: p.id, patch: { status: 'active' } })
                  }}>Restore</button>
                ) : null}
                {canDelete && <DeleteAction name={p.title} pending={pending} onDelete={()=>remove.mutate(p.id)} detail="Moves this record to Recently deleted. Existing records and media are retained. Active reservations, authenticity codes or linked pieces may prevent deletion."/>}
              </div></td>
            </tr>
          ))}
        </tbody>
      </table>
      {!isLoading && !error && data?.length === 0 && <p className="admin-empty">No pieces found.</p>}
      </div>
      <LoadMore hasNextPage={!!page.hasNextPage} isFetchingNextPage={page.isFetchingNextPage} onClick={() => void page.fetchNextPage()} />
      {canDelete && <CatalogTrash entity="products" />}
    </div>
  )
}
