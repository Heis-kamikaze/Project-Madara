import AtelierFileInput from './AtelierFileInput'
import { PendingLabel } from './Loading'
import { notify } from '../../lib/toast'
import { useState, type ChangeEvent } from 'react'
import { errorMessage } from '../../lib/api'
import type { UploadedFile } from '../../types/api'

interface Props {
  label: string
  accept: string
  upload: (file: File) => Promise<UploadedFile>
  onUploaded: (url: string) => void
}

/** Single-file picker (e.g. the landing-page video). */
export default function FileUpload({ label, accept, upload, onUploaded }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      onUploaded((await upload(file)).url)
      notify('success', 'Upload complete')
    } catch (err) {
      setError(errorMessage(err))
      notify('error', 'Upload failed', 'Please check the file and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <label>
      <span>{label}</span>
      <AtelierFileInput accept={accept} disabled={busy} onChange={onFile} />
      {busy ? <PendingLabel label="Uploading file">Upload</PendingLabel> : null}
      {error ? <small role="alert">{error}</small> : null}
    </label>
  )
}
