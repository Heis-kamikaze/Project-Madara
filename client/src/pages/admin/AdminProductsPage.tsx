import { atelierConfirm } from '../../lib/atelierConfirm'
import AtelierSelect from '../../components/ui/AtelierSelect'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCollections } from '../../api/collections'
import { useDeleteProduct, useProducts } from '../../api/products'
import ErrorMessage from '../../components/ui/ErrorMessage'
import Loading, { TableSkeletonRows } from '../../components/ui/Loading'
import StatusBadge from '../../components/ui/StatusBadge'
import { usePageTitle } from '../../hooks/usePageTitle'
import { formatNaira } from '../../lib/format'

export default function AdminProductsPage() {
  usePageTitle('Pieces · Admin')
  const [collectionId, setCollectionId] = useState('')
  const collections = useCollections({ status: 'all' })
  const { data, isLoading, error } = useProducts({ status: 'all', collectionId: collectionId || undefined, sort: 'date', order: 'desc', limit: 200 })
  const remove = useDeleteProduct()

  return (
    <div>
      <h1 data-anim="content">Pieces</h1>
      <p>
        <Link to="/admin/pieces/new">New piece</Link>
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
      <ErrorMessage error={error ?? remove.error} />
      <table>
        <thead>
          <tr>
            <th>Piece</th>
            <th>Collection</th>
            <th>Price</th>
            <th>Stock</th>
            <th>Status</th>
            <th />
          </tr>
        </thead>
        <tbody data-anim="content-list">
          {isLoading ? <TableSkeletonRows columns={6} /> : null}
          {data?.map((p) => (
            <tr key={p.id}>
              <td>
                <Link to={`/admin/pieces/${p.id}`}>{p.title}</Link>
              </td>
              <td>{p.collection?.title ?? '—'}</td>
              <td>{formatNaira(p.priceNgn)}</td>
              <td>{p.stock}</td>
              <td>
                <StatusBadge status={p.status} />
              </td>
              <td>
                {p.status === 'draft' ? (
                  <button type="button" onClick={async () => await atelierConfirm(`Delete "${p.title}"?`) && remove.mutate(p.id)}>
                    Delete
                  </button>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
