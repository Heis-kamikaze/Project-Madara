import { useAuth } from '../../auth/useAuth'
import { DeleteAction } from '../../components/ui/AdminRecord'
import '../../styles/admin-actions.css'
import AtelierDate from '../../components/ui/AtelierDate'
import { IconLeft } from '../../components/icons'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useCollection, useCreateCollection, useDeleteCollection, usePublishCollection, useUpdateCollection, type CollectionInput, type CollectionUpdate } from '../../api/collections'
import { uploadMedia } from '../../api/media'
import ErrorMessage from '../../components/ui/ErrorMessage'
import Field from '../../components/ui/Field'
import ImageUploader from '../../components/ui/ImageUploader'
import Loading, { PendingLabel } from '../../components/ui/Loading'
import { usePageTitle } from '../../hooks/usePageTitle'
import { fromLocalInput, toLocalInput } from '../../lib/format'
import type { Collection } from '../../types/api'

function CollectionForm({ initial }: { initial: Collection | null }) {
  const navigate = useNavigate()
  const create = useCreateCollection()
  const remove = useDeleteCollection()
  const { me } = useAuth()
  const canDelete = me?.role === 'owner' || me?.role === 'admin'
  const update = useUpdateCollection()
  const publish = usePublishCollection()
  const [title, setTitle] = useState(initial?.title ?? '')
  const [slug, setSlug] = useState(initial?.slug ?? '')
  const [story, setStory] = useState(initial?.story ?? '')
  const [cover, setCover] = useState<string[]>(initial?.coverImageUrl ? [initial.coverImageUrl] : [])
  const [from, setFrom] = useState(toLocalInput(initial?.availableFrom))
  const [until, setUntil] = useState(toLocalInput(initial?.availableUntil))
  const [restoreLegacy, setRestoreLegacy] = useState(false)
  const archived = initial?.status === 'archived'
  const untilIso = fromLocalInput(until)
  const dateChanged = until !== toLocalInput(initial?.availableUntil)
  const extendsWindow = archived && dateChanged && !!untilIso && new Date(untilIso).getTime() > Date.now() &&
    (!initial?.availableUntil || new Date(untilIso) > new Date(initial.availableUntil))

  async function onSubmit(e: FormEvent) {
    try {
      e.preventDefault()
      const explicitRestore = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'restore'
      const body: CollectionInput = {
        title: title.trim(),
        slug: slug.trim() || undefined,
        story: story.trim(),
        coverImageUrl: cover[0] ?? null,
        availableFrom: fromLocalInput(from),
        availableUntil: untilIso,
      }
      if (initial) {
        // Date picker has minute precision; don't turn an unchanged timestamp into a reschedule.
        const patch: CollectionUpdate = { ...body }
        if (!dateChanged) delete patch.availableUntil
        if (from === toLocalInput(initial.availableFrom)) delete patch.availableFrom
        if (explicitRestore) patch.restore = true
        if (restoreLegacy && (explicitRestore || extendsWindow)) patch.restoreLegacyPieces = true
        await update.mutateAsync({ id: initial.id, patch })
      } else await create.mutateAsync(body)
      navigate('/admin/collections')
    } catch {
      // The mutation cache reports the failure; keep the form intact.
      return
    }
  }

  async function onPublish() {
    try {
      if (!initial) return
      await publish.mutateAsync(initial.id)
      navigate('/admin/collections')
    } catch {
      // The mutation cache reports the failure; keep the form intact.
      return
    }
  }

  const pending = create.isPending || update.isPending

  return (
    <div>
      <p>
        <Link to="/admin/collections"><span className="inline-flex items-center gap-1"><IconLeft /> Collections</span></Link>
      </p>
      <h1 data-anim="content">{initial ? `Edit “${initial.title}”` : 'New collection'}</h1>
      <form data-anim="content" onSubmit={onSubmit}>
        <Field label="Title">
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
        </Field>
        <Field label="URL name (optional)" hint="Lowercase letters, numbers and hyphens. Generated from the title if blank.">
          <input value={slug} onChange={(e) => setSlug(e.target.value)} maxLength={80} pattern="[a-z0-9\-]+" />
        </Field>
        <Field label="Story">
          <textarea value={story} onChange={(e) => setStory(e.target.value)} maxLength={10000} rows={6} />
        </Field>
        <ImageUploader label="Cover art" value={cover} onChange={(urls) => setCover(urls.slice(-1))} upload={(f) => uploadMedia('collections', f)} max={1} />
        <Field label="Available from">
          <AtelierDate value={from} onValueChange={setFrom} withTime />
        </Field>
        <div id="availability" tabIndex={-1}>
          <Field label="Available until" hint="When this time passes, the collection is archived automatically. Extending an archived collection to a future date restores it when saved.">
            <AtelierDate value={until} onValueChange={setUntil} withTime />
          </Field>
        </div>
        {archived && <div className="admin-restore-notice" role="status">
          <p>{extendsWindow ? 'Saving this future archive date will restore the collection and its eligible pieces.' : 'This collection is archived. Set a future Available until date (or clear it), then select Restore collection.'}</p>
          <p>Previously sold-out pieces remain sold out unless restocked. Independently archived pieces stay archived.</p>
          <label><input type="checkbox" checked={restoreLegacy} onChange={e => setRestoreLegacy(e.target.checked)} /> Also restore legacy archived pieces with unknown archive history.</label>
          <small>Only select this if you have reviewed those pieces. Older records may include individually archived items.</small>
        </div>}
        <button type="submit" disabled={remove.isPending || pending || publish.isPending}>
          {pending ? <PendingLabel label="Saving…">Save</PendingLabel> : extendsWindow ? 'Save & restore' : 'Save'}
        </button>
        {archived && !extendsWindow ? (
          <button type="submit" value="restore" disabled={remove.isPending || pending || (!!untilIso && new Date(untilIso).getTime() <= Date.now())}>Restore collection</button>
        ) : null}
        {initial?.status === 'draft' ? (
          <button type="button" disabled={remove.isPending || publish.isPending || pending} onClick={() => void onPublish()}>
            {publish.isPending ? <PendingLabel label="Publishing collection">Publish now</PendingLabel> : <>Publish now</>}
          </button>
        ) : null}
      </form>
      {initial && canDelete && <div className="mt-5 border-t border-line pt-4"><DeleteAction name={initial.title} pending={remove.isPending || create.isPending || update.isPending || publish.isPending} detail="Permanently removes an empty collection without order history. Move or delete pieces first. If featured, the landing selection is cleared. This cannot be undone." onDelete={() => void remove.mutateAsync(initial.id).then(() => navigate('/admin/collections', { replace: true })).catch(() => undefined)} /></div>}
      <ErrorMessage error={remove.error ?? create.error ?? update.error ?? publish.error} />
    </div>
  )
}

export default function AdminCollectionFormPage() {
  const { id } = useParams()
  const existing = useCollection(id)
  usePageTitle(id ? 'Edit collection · Admin' : 'New collection · Admin')

  if (id && existing.isLoading) return <div><h1>Edit collection</h1><Loading variant="admin-collection-form" /></div>
  if (id && (existing.error || !existing.data)) return <ErrorMessage error={existing.error ?? new Error('Collection not found')} />
  return <CollectionForm key={id ?? 'new'} initial={existing.data?.collection ?? null} />
}
