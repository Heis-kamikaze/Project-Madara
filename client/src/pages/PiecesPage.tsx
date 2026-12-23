import AtelierDate from '../components/ui/AtelierDate'
import AtelierSelect from '../components/ui/AtelierSelect'
import { usePageMotion } from '../lib/usePageMotion'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useProducts, type ProductFilters } from '../api/products'
import ErrorMessage from '../components/ui/ErrorMessage'
import Loading from '../components/ui/Loading'
import ProductCard from '../components/ui/ProductCard'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { usePageTitle } from '../hooks/usePageTitle'

type SortKey = 'newest' | 'oldest' | 'price-asc' | 'price-desc' | 'az'
const SORTS: Record<SortKey, Pick<ProductFilters, 'sort' | 'order'>> = {
  newest: { sort: 'release', order: 'desc' },
  oldest: { sort: 'release', order: 'asc' },
  'price-asc': { sort: 'price', order: 'asc' },
  'price-desc': { sort: 'price', order: 'desc' },
  az: { sort: 'release', order: 'desc' }, // sorted by title below
}

/** "Singles": every piece, price only. The topbar search sends ?q=… here. */
export default function PiecesPage() {
  usePageTitle('Singles')
  const [params] = useSearchParams()
  const q = params.get('q')?.trim() || undefined

  const [sortKey, setSortKey] = useState<SortKey>('newest')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [archived, setArchived] = useState(false)
  const min = useDebouncedValue(minPrice, 400)
  const max = useDebouncedValue(maxPrice, 400)

  const { data, isLoading, error } = useProducts({
    status: archived ? 'archived' : undefined,
    q,
    minPrice: min ? Number(min) : undefined,
    maxPrice: max ? Number(max) : undefined,
    releasedFrom: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
    releasedTo: to ? new Date(`${to}T23:59:59`).toISOString() : undefined,
    ...SORTS[sortKey],
  })
  const items = useMemo(() => (sortKey === 'az' ? [...(data ?? [])].sort((a, b) => a.title.localeCompare(b.title)) : (data ?? [])), [data, sortKey])

  const motionRoot = usePageMotion({ listKey: JSON.stringify(items.map((item) => item.id)), scroll: true })

  return (
    <section ref={motionRoot} className="atelier-catalog pt-2 lg:pt-6">
      <div className="atelier-masthead"><p className="eyebrow">The pieces</p><h1>Singles</h1></div>
      <div className="atelier-catalog-toolbar flex flex-wrap items-center justify-between gap-3">
        <p className="tag">Price · Date · A–Z</p>
        <label className="!flex items-center gap-2">
          <span className="!mb-0">Sort</span>
          <AtelierSelect value={sortKey} onValueChange={(value) => setSortKey(value as SortKey)} className="atelier-select-compact">
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="az">A–Z</option>
          </AtelierSelect>
        </label>
      </div>

      {q ? (
        <p className="atelier-filter mt-3 text-[13px] text-ink-soft">
          Results for “{q}” ·{' '}
          <Link to="/pieces" className="underline underline-offset-4">
            clear
          </Link>
        </p>
      ) : null}

      <details className="atelier-filter mt-3 text-[13px] text-ink-soft">
        <summary className="inline-block">Filters</summary>
        <div className="mt-3 grid max-w-xl grid-cols-2 gap-3">
          <label>
            <span>Min price ₦</span>
            <input type="number" min={0} value={minPrice} onChange={(e) => setMinPrice(e.target.value)} />
          </label>
          <label>
            <span>Max price ₦</span>
            <input type="number" min={0} value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
          </label>
          <label>
            <span>Released from</span>
            <AtelierDate value={from} onValueChange={setFrom} />
          </label>
          <label>
            <span>Released until</span>
            <AtelierDate value={to} onValueChange={setTo} />
          </label>
          <label className="col-span-2">
            <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} />
            Show archived pieces
          </label>
        </div>
      </details>

      {isLoading ? <Loading variant="cards" className="mt-4" /> : null}
      <ErrorMessage error={error} />
      {data && items.length === 0 ? <p className="mt-8 text-[13px] text-ink-faint">No pieces match.</p> : null}
      <ul data-anim="stagger" className="mt-4 atelier-gallery-grid grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-7 lg:gap-y-12">
        {items.map((p) => (
          <li key={p.id}>
            <ProductCard slug={p.slug} title={p.title} priceNgn={p.priceNgn} imageUrl={p.imageUrls[0]} status={p.collection?.status === 'archived' ? 'archived' : p.status} />
          </li>
        ))}
      </ul>
    </section>
  )
}
