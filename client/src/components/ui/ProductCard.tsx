import { Link } from 'react-router-dom'
import { formatNaira } from '../../lib/format'
import Media from './Media'

interface Props {
  slug: string
  title: string
  priceNgn: number
  imageUrl?: string | null
  status: string
}

/** "Just the piece, with the price": photo and price only. Archived pieces are greyed out with a lock. */
export default function ProductCard({ slug, title, priceNgn, imageUrl, status }: Props) {
  const archived = status === 'archived'
  return (
    <article className="atelier-gallery-card" data-status={status}>
      <Link to={`/pieces/${slug}`} className="atelier-gallery-link block" aria-label={archived ? `${title} (archived)` : title}>
        <Media src={imageUrl} seed={slug} alt={title} locked={archived} className="aspect-[4/5] w-full" />
        <h3 className="house-piece-title">{title}</h3>
        <p className={`atelier-caption price mt-3 text-[13px] lg:text-[15px] ${archived || status === 'sold_out' ? 'text-ink-faint' : ''}`}>
          {status === 'sold_out' ? 'Sold out' : archived ? 'Archived' : formatNaira(priceNgn)}
        </p>
      </Link>
    </article>
  )
}
