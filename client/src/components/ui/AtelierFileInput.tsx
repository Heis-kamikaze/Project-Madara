import { useId, type ChangeEvent } from 'react'
import { UploadCloud, ImagePlus } from 'lucide-react'
export default function AtelierFileInput({ accept, multiple, disabled, onChange }: { accept: string; multiple?: boolean; disabled?: boolean; onChange: (e: ChangeEvent<HTMLInputElement>) => void }) {
  const id = useId(), Symbol = multiple ? ImagePlus : UploadCloud
  return <div className="atelier-upload"><input id={id} className="atelier-upload-input" type="file" accept={accept} multiple={multiple} disabled={disabled} onChange={onChange} aria-label={multiple?'Add images':'Choose file'}/><div className="atelier-upload-face" aria-hidden="true"><Symbol size={24} strokeWidth={1.3}/><strong>{multiple?'Add images':'Choose file'}</strong><span>{multiple?'Select photographs from your device':'Select a file from your device'}</span></div></div>
}
