import { usePageMotion } from '../lib/usePageMotion'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useClosetItem, useUpdateClosetItem } from '../api/closet'
import ErrorMessage from '../components/ui/ErrorMessage'
import Loading, { PendingLabel } from '../components/ui/Loading'
import Media from '../components/ui/Media'
import StatusBadge from '../components/ui/StatusBadge'
import { usePageTitle } from '../hooks/usePageTitle'
import { formatDate } from '../lib/format'
import type { ClosetItem } from '../types/api'

function NotesForm({ item }: { item: ClosetItem }) {
  const update = useUpdateClosetItem()
  const [notes, setNotes] = useState(item.notes ?? '')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        update.mutate({ id: item.id, patch: { notes: notes.trim() || null } })
      }}
    >
      <label>
        <span>Private notes</span>
        <textarea value={notes} onChange={(e) => { setNotes(e.target.value); update.reset() }} maxLength={1000} rows={3} />
      </label>
      <button type="submit" disabled={update.isPending || notes.trim() === (item.notes ?? '').trim()} className="btn btn-outline btn-sm self-start">
        {update.isPending ? <PendingLabel label="Saving notes">Save notes</PendingLabel> : <>Save notes</>}
      </button>
      {update.isSuccess && <p role="status">Notes saved.</p>}
      <ErrorMessage error={update.error} />
    </form>
  )
}

export default function ClosetItemPage() {
  const { id } = useParams()
  const { data: item, isLoading, error } = useClosetItem(id)
  usePageTitle(item?.title ?? 'Closet')
  const update = useUpdateClosetItem()

  const motionRoot = usePageMotion({ revealKey: !isLoading && !error && item ? item.id : false })

  if (isLoading) return <Loading variant="closet-detail" />
  if (error || !item) return <ErrorMessage error={error ?? new Error('Item not found')} />

  return (
    <article ref={motionRoot} className="closet-detail-v6">
      <div className="closet-detail-gallery">
        {item.imageUrls.length > 0 ? item.imageUrls.map((url) => <Media key={url} src={url} seed={item.id} alt={item.title} className="aspect-[4/5] w-full" />) : <Media seed={item.id} className="aspect-[4/5] w-full" />}
      </div>
      <div className="closet-detail-copy">
        <Link to="/closet" className="closet-back">← My closet</Link>
        <p className="tag">{item.source === 'custom' ? 'Custom piece' : 'Collection piece'}</p>
        <h1 data-anim="reveal" className="mt-1 font-serif text-[22px] lg:text-[34px]">{item.title}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-ink-soft">
          <StatusBadge status={item.status} /> added {formatDate(item.addedAt)}
        </p>
        {item.story ? <p className="mt-4 text-[12.5px] leading-relaxed text-ink-soft">{item.story}</p> : null}

        <p className="mt-5 text-[12.5px]">
          {item.authenticated ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-light px-3.5 py-1.5 text-[11px] font-semibold text-espresso">
              <span className="size-1.5 rounded-full bg-espresso" /> Piece Verified
            </span>
          ) : item.authenticityCode ? (
            <>
              Not authenticated yet.{' '}
              <Link to={`/verify/${item.authenticityCode}`} className="underline underline-offset-4">
                Scan or enter the code on your packaging
              </Link>{' '}
              to verify it.
            </>
          ) : null}
        </p>

        <button type="button" disabled={update.isPending} onClick={() => update.mutate({ id: item.id, patch: { isFavorite: !item.isFavorite } })} className="btn btn-outline btn-sm mt-5">
          {update.isPending ? <PendingLabel label="Updating favourites">{item.isFavorite ? 'Remove from favourites' : 'Add to favourites'}</PendingLabel> : <>{item.isFavorite ? 'Remove from favourites' : 'Add to favourites'}</>}
        </button>
        <ErrorMessage error={update.error} />
        <div className="closet-notes">
          <NotesForm key={item.id} item={item} />
        </div>
      </div>
    </article>
  )
}
