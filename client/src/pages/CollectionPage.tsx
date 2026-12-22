import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCollection } from '../api/collections'
import { useProducts } from '../api/products'
import AtelierSelect from '../components/ui/AtelierSelect'
import ErrorMessage from '../components/ui/ErrorMessage'
import HelpLink from '../components/ui/HelpLink'
import Loading from '../components/ui/Loading'
import Media from '../components/ui/Media'
import ProductCard from '../components/ui/ProductCard'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { usePageTitle } from '../hooks/usePageTitle'
import { formatDate } from '../lib/format'
import { usePageMotion } from '../lib/usePageMotion'

export default function CollectionPage() {
  const { idOrSlug } = useParams()
  const { data, isLoading, error } = useCollection(idOrSlug)
  const collection = data?.collection
  usePageTitle(collection?.title ?? 'Collection')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [sort, setSort] = useState<'release' | 'price-asc' | 'price-desc'>('release')
  const min = useDebouncedValue(minPrice, 400), max = useDebouncedValue(maxPrice, 400)
  const pieces = useProducts({ collectionId: collection?.id, status: 'all', minPrice: min ? Number(min) : undefined, maxPrice: max ? Number(max) : undefined, sort: sort === 'release' ? 'release' : 'price', order: sort === 'price-desc' ? 'desc' : 'asc' }, !!collection)
  const motionRoot = usePageMotion({ revealKey: collection?.id ?? false, listKey: pieces.data && collection ? JSON.stringify([collection.id, ...pieces.data.map(p => p.id)]) : false, collectionIntro: true, scroll: true })
  if (isLoading) return <Loading variant="collection" />
  if (error || !collection) return <ErrorMessage error={error ?? new Error('Collection not found')} />
  const archived = collection.status === 'archived'
  const paragraphs = (collection.story ?? '').trim().split(/\n\s*\n/).filter(Boolean)
  const visiblePieces = pieces.data?.filter(p => p.status !== 'draft')
  return <article ref={motionRoot} className="atelier-collection collection-editorial">
    <header className="collection-editorial-head" data-anim="collection-intro">
      <Link to={archived ? '/collections?view=archive' : '/collections'} className="collection-back">← {archived ? 'The archive' : 'All collections'}</Link>
      <p className="eyebrow">The house of Aradam · Collections</p>
      <h1>{collection.title}</h1>
      <div className="collection-byline">
        <span>Collection story</span>
        {collection.availableFrom && <time dateTime={collection.availableFrom}>{formatDate(collection.availableFrom, true)}</time>}
        {archived ? <span className="collection-archive-label">Archived{collection.archiveReason === 'sold_out' ? ' · sold out' : ''}</span> : collection.availability === 'upcoming' ? <span>Opens {formatDate(collection.availableFrom, true)}</span> : collection.availableUntil ? <span>Available until {formatDate(collection.availableUntil, true)}</span> : <span>Available now</span>}
      </div>
    </header>
    <figure className="collection-cover" data-anim="content">
      <Media src={collection.coverImageUrl} seed={collection.slug} alt={collection.title} locked={archived} className="collection-cover-media" />
      <figcaption><span>ARADAM / Collection journal</span><span>{collection.title}</span></figcaption>
    </figure>
    {paragraphs.length > 0 && <section aria-label="Collection story" className="collection-story" data-anim="content">
      <p className="eyebrow">The story</p>
      {paragraphs.map((paragraph, i) => <p key={i} className={i === 0 ? 'collection-lead' : undefined}>{paragraph}</p>)}
    </section>}
    {archived && <aside role="note" className="collection-archive-note"><p>This collection has been archived and can no longer be ordered.</p><HelpLink about={collection.title} /></aside>}
    <section className="collection-pieces" aria-labelledby="collection-pieces-heading">
      <header className="collection-pieces-head" data-anim="content"><div><p className="eyebrow">The selection</p><h2 id="collection-pieces-heading">Pieces from the collection</h2></div><p className="tag" aria-live="polite">{visiblePieces ? `${visiblePieces.length} ${visiblePieces.length === 1 ? 'piece' : 'pieces'}` : ' '}</p></header>
      <details className="atelier-filter collection-filter"><summary>Filter &amp; sort</summary><div className="collection-filter-fields"><label><span>Min ₦</span><input type="number" min={0} value={minPrice} onChange={e => setMinPrice(e.target.value)} /></label><label><span>Max ₦</span><input type="number" min={0} value={maxPrice} onChange={e => setMaxPrice(e.target.value)} /></label><label><span>Sort by</span><AtelierSelect value={sort} onValueChange={value => setSort(value as typeof sort)}><option value="release">Release order</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option></AtelierSelect></label></div></details>
      {pieces.isLoading && <Loading variant="collection-pieces" />}
      <ErrorMessage error={pieces.error} />
      <ul data-anim="stagger" aria-label="Pieces" className="collection-piece-grid">{visiblePieces?.map(p => <li key={p.id}><ProductCard slug={p.slug} title={p.title} priceNgn={p.priceNgn} imageUrl={p.imageUrls[0]} status={archived ? 'archived' : p.status} /></li>)}</ul>
      {visiblePieces?.length === 0 && <p className="mt-4 text-sm text-ink-faint">No pieces match these filters.</p>}
    </section>
  </article>
}
