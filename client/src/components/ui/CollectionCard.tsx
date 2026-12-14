import { Link } from 'react-router-dom'
import { formatDate } from '../../lib/format'
import type { Collection } from '../../types/api'
import Media from './Media'

/** Archived collections are greyed out with a lock. */
export default function CollectionCard({ collection: c }: { collection: Collection }) {
  const archived = c.status === 'archived'
  const note = archived
    ? 'Archived'
    : c.availability === 'upcoming'
      ? `Opens ${formatDate(c.availableFrom)}`
      : c.availableUntil
        ? `Until ${formatDate(c.availableUntil)}`
        : 'Available now'
  return (
    <article className="atelier-gallery-card" data-status={c.status} data-availability={c.availability}>
      <Link to={`/collections/${c.slug}`} className="atelier-gallery-link block" aria-label={archived ? `${c.title} (archived)` : undefined}>
        <Media src={c.coverImageUrl} seed={c.slug} alt={c.title} locked={archived} className="aspect-[4/5] w-full" />
        <h3 className={`atelier-collection-name mt-3 font-serif ${archived ? 'text-ink-soft' : ''}`}>{c.title}</h3>
        <p className="mt-1 text-[11px] text-ink-soft">{note}</p>
      </Link>
    </article>
  )
}
