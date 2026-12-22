import SkeletonImage from './SkeletonImage'
import { swatchFor } from '../../lib/swatch'
import { IconLock } from '../icons'

interface Props {
  src?: string | null
  /** Any stable string; picks the placeholder gradient when there is no photo. */
  seed: string
  alt?: string
  className?: string
  /** Archived item: greyed out with a visible, labelled archive badge. */
  locked?: boolean
}

/** A photo that fills its box, or a house-colour gradient until a photo is uploaded. Give it a size via className. */
export default function Media({ src, seed, alt = '', className = '', locked = false }: Props) {
  const gradient = swatchFor(seed)
  return (
    <div className={`atelier-media swatch ${src || locked ? 'bg-bg-alt' : gradient} ${className}`} data-locked={locked || undefined} data-has-image={!!src}>
      {/* The artwork sits on its own layer so greying it out never greys the lock icon. */}
      <div className={`absolute inset-0 ${!src && locked ? gradient : ''} ${locked ? 'opacity-60 grayscale' : ''}`}>
        {src ? <SkeletonImage src={src} alt={alt} loading="lazy" className="absolute inset-0 size-full object-cover" /> : null}
      </div>
      {locked ? (
        <div className="archive-media-overlay">
          <span className="archive-media-label"><IconLock className="size-3.5" /> Archived</span>
        </div>
      ) : null}
    </div>
  )
}
