import { AdminRecord, DeleteAction } from '../../components/ui/AdminRecord'
import Media from '../../components/ui/Media'
import { useState, type FormEvent } from 'react'
import { uploadMedia } from '../../api/media'
import { useCreateMuseumEntry, useDeleteMuseumEntry, useMuseum, useUpdateMuseumEntry, type MuseumInput } from '../../api/museum'
import ErrorMessage from '../../components/ui/ErrorMessage'
import Field from '../../components/ui/Field'
import ImageUploader from '../../components/ui/ImageUploader'
import Loading, { PendingLabel } from '../../components/ui/Loading'
import { usePageTitle } from '../../hooks/usePageTitle'
import type { MuseumEntry } from '../../types/api'

function MuseumForm({ initial, onDone }: { initial: MuseumEntry | null; onDone: () => void }) {
  const create = useCreateMuseumEntry()
  const update = useUpdateMuseumEntry()
  const [title, setTitle] = useState(initial?.title ?? '')
  const [story, setStory] = useState(initial?.story ?? '')
  const [images, setImages] = useState<string[]>(initial?.imageUrls ?? [])
  const [consent, setConsent] = useState(initial?.clientConsent ?? false)
  const [published, setPublished] = useState(initial?.published ?? false)
  const [order, setOrder] = useState(String(initial?.order ?? 0))

  async function onSubmit(e: FormEvent) {
    try {
      e.preventDefault()
      const body: MuseumInput = {
        title: title.trim(),
        story: story.trim(),
        imageUrls: images,
        clientConsent: consent,
        published,
        order: Math.max(0, Math.round(Number(order))),
      }
      if (initial) await update.mutateAsync({ id: initial.id, patch: body })
      else await create.mutateAsync(body)
      onDone()
    } catch {
      // The mutation cache reports the failure; keep the form intact.
      return
    }
  }

  return (
    <form data-anim="content" onSubmit={onSubmit}>
      <h2 data-anim="content">{initial ? 'Edit entry' : 'New entry'}</h2>
      <Field label="Title">
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
      </Field>
      <Field label="Story">
        <textarea value={story} onChange={(e) => setStory(e.target.value)} maxLength={5000} rows={4} />
      </Field>
      <ImageUploader value={images} onChange={setImages} upload={(f) => uploadMedia('museum', f)} max={12} />
      <label>
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> The client has agreed to show this piece
      </label>
      <label>
        <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} /> Published (needs consent and at least one image)
      </label>
      <Field label="Position" hint="Lower numbers come first">
        <input type="number" min={0} value={order} onChange={(e) => setOrder(e.target.value)} />
      </Field>
      <button type="submit" disabled={create.isPending || update.isPending}>
        {create.isPending || update.isPending ? <PendingLabel label="Saving museum entry">Save</PendingLabel> : <>Save</>}
      </button>
      <button type="button" onClick={onDone}>
        Cancel
      </button>
      <ErrorMessage error={create.error ?? update.error} />
    </form>
  )
}

export default function AdminMuseumPage() {
  usePageTitle('Museum · Admin')
  const { data, isLoading, error } = useMuseum(true)
  const remove = useDeleteMuseumEntry()
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const current = data?.find((e) => e.id === editing) ?? null

  return (
    <div>
      <h1 data-anim="content">Museum</h1>
      {editing && (editing === 'new' || current) ? (
        <MuseumForm key={editing} initial={current} onDone={() => setEditing(null)} />
      ) : (
        <button type="button" disabled={remove.isPending} onClick={() => setEditing('new')}>
          New entry
        </button>
      )}
      {isLoading ? <Loading variant="admin-media" /> : null}
      <ErrorMessage error={error ?? remove.error} />
      <ul data-anim="content-list">
        {data?.map((entry) => (
          <AdminRecord key={entry.id} title={entry.title} meta={`${entry.published?'Published':'Draft'} · ${entry.clientConsent?'Consent recorded':'Consent required'}`} media={<Media src={entry.imageUrls[0]} seed={entry.id} className="aspect-square w-full"/>} actions={<><button type="button" disabled={remove.isPending || editing !== null} onClick={()=>setEditing(entry.id)}>Edit</button><DeleteAction name={entry.title} pending={remove.isPending || editing !== null} onDelete={()=>remove.mutate(entry.id)}/></>}/>
        ))}
      </ul>
      {!isLoading && !error && data?.length === 0 && <p className="admin-empty">No museum entries yet.</p>}
    </div>
  )
}
