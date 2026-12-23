import AtelierFileInput from './AtelierFileInput'
import SkeletonImage from './SkeletonImage'
import Loading from './Loading'
import { notify } from '../../lib/toast'
import { useState, type ChangeEvent } from 'react'
import { errorMessage } from '../../lib/api'
import type { UploadedFile } from '../../types/api'

interface Props {
  value: string[]
  onChange: (urls: string[]) => void
  upload: (file: File) => Promise<UploadedFile>
  max?: number
  label?: string
}

/** Multi-image picker: uploads each file to the API and keeps the returned URLs. */
export default function ImageUploader({ value, onChange, upload, max = 8, label = 'Images' }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, Math.max(0, max - value.length))
    e.target.value = ''
    if (files.length === 0) return
    setBusy(true)
    setError(null)
    try {
      const uploaded = await Promise.all(files.map((f) => upload(f)))
      onChange([...value, ...uploaded.map((u) => u.url)])
      notify('success', 'Upload complete')
    } catch (err) {
      setError(errorMessage(err))
      notify('error', 'Upload failed', 'Please check the file and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <fieldset>
      <legend>{label}</legend>
      {value.length > 0 ? (
        <ul className="mb-3 flex flex-wrap gap-3">
          {value.map((url) => (
            <li key={url} className="w-24">
              <SkeletonImage src={url} alt="" className="aspect-square w-24 rounded-md border border-line object-cover" />
              <button type="button" onClick={() => onChange(value.filter((u) => u !== url))} className="mt-1 text-[10px] text-ink-soft underline">
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <AtelierFileInput accept="image/jpeg,image/png,image/webp,image/avif" multiple disabled={busy || value.length >= max} onChange={onFiles} />
      {busy ? <Loading variant="upload-preview" count={1} label="Uploading images" /> : null}
      {error ? <p role="alert">{error}</p> : null}
    </fieldset>
  )
}
