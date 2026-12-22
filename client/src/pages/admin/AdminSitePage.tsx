import AtelierSelect from '../../components/ui/AtelierSelect'
import SkeletonVideo from '../../components/ui/SkeletonVideo'
import SkeletonImage from '../../components/ui/SkeletonImage'
import { useState, type FormEvent } from 'react'
import { useCollections } from '../../api/collections'
import { uploadMedia } from '../../api/media'
import { useLanding, useUpdateLanding } from '../../api/site'
import ErrorMessage from '../../components/ui/ErrorMessage'
import Field from '../../components/ui/Field'
import FileUpload from '../../components/ui/FileUpload'
import Loading, { PendingLabel } from '../../components/ui/Loading'
import { usePageTitle } from '../../hooks/usePageTitle'
import type { LandingConfig } from '../../types/api'

function LandingForm({ initial }: { initial: LandingConfig }) {
  const update = useUpdateLanding()
  const collections = useCollections({ status: 'active' })
  const [headline, setHeadline] = useState(initial.headline)
  const [subheadline, setSubheadline] = useState(initial.subheadline ?? '')
  const [featured, setFeatured] = useState(initial.featuredCollectionId ?? '')
  const [video, setVideo] = useState(initial.heroVideoUrl)
  const [poster, setPoster] = useState(initial.heroPosterUrl)
  const [saved, setSaved] = useState(false)

  async function onSubmit(e: FormEvent) {
    try {
      e.preventDefault()
      setSaved(false)
      await update.mutateAsync({
        headline: headline.trim(),
        subheadline: subheadline.trim() || null,
        featuredCollectionId: featured || null,
        heroVideoUrl: video,
        heroPosterUrl: poster,
      })
      setSaved(true)
    } catch {
      // The mutation cache reports the failure; keep the form intact.
      return
    }
  }

  return (
    <form data-anim="content" onSubmit={onSubmit}>
      <Field label="Headline">
        <input value={headline} onChange={(e) => setHeadline(e.target.value)} maxLength={120} required />
      </Field>
      <Field label="Subheadline">
        <input value={subheadline} onChange={(e) => setSubheadline(e.target.value)} maxLength={240} />
      </Field>
      <Field label="Featured collection">
        <AtelierSelect disabled={collections.isLoading} value={featured} onValueChange={(value) => setFeatured(value)}>
          <option value="">None</option>
          {collections.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </AtelierSelect>
      </Field>

      {collections.isLoading ? <Loading variant="inline" label="Loading collections" /> : null}
      <ErrorMessage error={collections.error} />
      <h2 data-anim="content">Background video</h2>
      {video ? <SkeletonVideo src={video} poster={poster ?? undefined} muted controls width={320} /> : <p>No video set.</p>}
      <FileUpload label="Upload a video (mp4 or webm)" accept="video/mp4,video/webm" upload={(f) => uploadMedia('landing', f)} onUploaded={setVideo} />
      {video ? (
        <button type="button" onClick={() => {setVideo(null);setSaved(false)}}>
          Remove video
        </button>
      ) : null}
      <FileUpload label="Poster image (shown while the video loads)" accept="image/jpeg,image/png,image/webp,image/avif" upload={(f) => uploadMedia('landing', f)} onUploaded={setPoster} />
      {poster ? <div className="admin-media-preview"><SkeletonImage src={poster} alt="Landing poster" width={160}/><button type="button" onClick={()=>{setPoster(null);setSaved(false)}}>Remove poster</button></div> : null}

      <button type="submit" disabled={update.isPending}>
        {update.isPending ? <PendingLabel label="Saving…">Save landing page</PendingLabel> : 'Save landing page'}
      </button>
      {saved ? <p role="status">Saved.</p> : null}
      <ErrorMessage error={update.error} />
    </form>
  )
}

export default function AdminSitePage() {
  usePageTitle('Landing page · Admin')
  const { data, isLoading, error } = useLanding()
  return (
    <div>
      <h1 data-anim="content">Landing page</h1>
      {isLoading ? <Loading variant="admin-site" /> : null}
      <ErrorMessage error={error} />
      {data ? <LandingForm initial={data} /> : null}
    </div>
  )
}
