import { useApiMutation, usePaged } from '../../api/query'
import { api } from '../../lib/api'
import { atelierConfirm } from '../../lib/atelierConfirm'
import ErrorMessage from './ErrorMessage'
import LoadMore from './LoadMore'
import Loading from './Loading'
import { formatDate } from '../../lib/format'

type TrashRecord = { id: string; title: string; deletedAt: string }
export default function CatalogTrash({ entity }: { entity: 'products' | 'collections' }) {
  const trash = usePaged<TrashRecord>(['catalog-trash', entity], `/${entity}/_trash`, { limit: 50 })
  const restore = useApiMutation((id: string) => api.post(`/${entity}/${id}/restore-deleted`), [['catalog-trash'], ['products'], ['product'], ['collections'], ['collection']], 'Restored to catalogue')
  return <section className="mt-8 border-t border-line pt-5"><h2>Recently deleted</h2><p className="text-sm text-ink-soft">Published records return as archived; review before reopening sales. Restore collections before their pieces.</p>
    {trash.isLoading && <Loading variant="admin-records" />}
    <ErrorMessage error={trash.error ?? restore.error} />
    {!trash.isLoading && !trash.error && !trash.items.length && <p>Trash is empty.</p>}
    <ul>{trash.items.map(item => <li key={item.id} className="flex flex-wrap justify-between gap-3 py-3 border-b border-line"><span>{item.title} · {formatDate(item.deletedAt)}</span><button type="button" disabled={restore.isPending} onClick={async () => { if (await atelierConfirm(`Restore “${item.title}”?`)) restore.mutate(item.id) }}>Restore</button></li>)}</ul>
    <LoadMore hasNextPage={!!trash.hasNextPage} isFetchingNextPage={trash.isFetchingNextPage} onClick={() => void trash.fetchNextPage()} />
  </section>
}
