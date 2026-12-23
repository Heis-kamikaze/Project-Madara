import AtelierDate from '../components/ui/AtelierDate'
import AtelierSelect from '../components/ui/AtelierSelect'
import { usePageMotion } from '../lib/usePageMotion'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useCollections, type CollectionFilters } from '../api/collections'
import CollectionCard from '../components/ui/CollectionCard'
import ErrorMessage from '../components/ui/ErrorMessage'
import Loading from '../components/ui/Loading'
import { usePageTitle } from '../hooks/usePageTitle'

type SortKey = 'newest' | 'oldest' | 'az'
const SORTS: Record<SortKey, Pick<CollectionFilters, 'sort' | 'order'>> = {
  newest: { sort: 'release', order: 'desc' },
  oldest: { sort: 'release', order: 'asc' },
  az: { sort: 'title', order: 'asc' },
}

export default function CollectionsPage() {
  usePageTitle('Collections')
  const [params, setParams] = useSearchParams()
  const archived = params.get('view') === 'archive'
  const [sortKey, setSortKey] = useState<SortKey>('newest')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const { data, isLoading, error } = useCollections({
    status: archived ? 'archived' : 'active',
    ...SORTS[sortKey],
    releaseFrom: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
    releaseTo: to ? new Date(`${to}T23:59:59`).toISOString() : undefined,
  })

  const motionRoot = usePageMotion({ listKey: data ? JSON.stringify(data.map((collection) => collection.id)) : false, scroll: true })

  const tab = (isArchive: boolean, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={archived === isArchive}
      onClick={() => setParams(isArchive ? { view: 'archive' } : {})}
      className={`rounded-[2px] border px-4 py-2 text-[11px] font-semibold tracking-[0.06em] transition-colors ${archived === isArchive ? 'border-ink bg-ink text-bg' : 'border-line text-ink-soft hover:bg-bg-alt'}`}
    >
      {label}
    </button>
  )

  return (
    <section ref={motionRoot} className="atelier-catalog pt-2 lg:pt-6">
      <div className="atelier-masthead"><p className="eyebrow">The collections</p><h1>{archived ? 'Archive' : 'Collections'}</h1></div>
      <div className="atelier-catalog-toolbar flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Collections view" className="flex gap-2">
          {tab(false, 'Current')}
          {tab(true, 'Archive')}
        </div>
        <label className="!flex items-center gap-2">
          <span className="!mb-0 whitespace-nowrap">Sort</span>
          <AtelierSelect value={sortKey} onValueChange={(value) => setSortKey(value as SortKey)} className="atelier-select-compact">
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="az">A–Z</option>
          </AtelierSelect>
        </label>
      </div>

      <details className="atelier-filter mt-3 text-[13px] text-ink-soft">
        <summary className="inline-block">Filter by release date</summary>
        <div className="mt-3 grid max-w-md grid-cols-2 gap-3">
          <label>
            <span>From</span>
            <AtelierDate value={from} onValueChange={setFrom} />
          </label>
          <label>
            <span>Until</span>
            <AtelierDate value={to} onValueChange={setTo} />
          </label>
        </div>
      </details>

      {archived ? <p className="mt-4 max-w-md text-[12px] leading-relaxed text-ink-soft">Collections whose window has closed or that sold out. They can be viewed but not ordered.</p> : null}

      {isLoading ? <Loading variant="collection-cards" className="mt-5" /> : null}
      <ErrorMessage error={error} />
      {data && data.length === 0 ? <p className="mt-8 text-[13px] text-ink-faint">{archived ? 'The archive is empty.' : 'No collections are open right now.'}</p> : null}
      <ul data-anim="stagger" className="mt-5 atelier-gallery-grid grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-7 lg:gap-y-12">
        {data?.map((c) => (
          <li key={c.id}>
            <CollectionCard collection={c} />
          </li>
        ))}
      </ul>
    </section>
  )
}
