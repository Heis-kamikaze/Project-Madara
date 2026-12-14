import SkeletonImage from './SkeletonImage'
import { swatchFor } from '../../lib/swatch'
import { IconLock } from '../icons'

interface Props {
  src?: string | null
  /** Any stable string; picks the placeholder gradient when there is no photo. */
  seed: string
  alt?: string
  className?: string
  /** Archived item: greyed out with a lock icon centred on top. */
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
        <span role="img" aria-label="Archived" className="absolute inset-0 flex items-center justify-center bg-scrim/30">
          <span className="flex size-11 items-center justify-center rounded-full bg-dark-surface/85 text-on-dark">
            <IconLock className="size-[18px]" />
          </span>
        </span>
      ) : null}
    </div>
  )
}
