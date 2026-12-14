import { useSyncExternalStore } from 'react'
import swanLight from '../../assets/brand/swan-light.png'
import swanDark from '../../assets/brand/swan-dark.png'
import { getTheme, subscribeTheme } from '../../theme/theme'

interface SwanMarkProps {
  className?: string
  alt?: string
  /** These menu centres sit on an intentionally dark surface in both themes. */
  onDarkSurface?: boolean
  /** Keep the white artwork regardless of the app theme. */
  forceWhite?: boolean
}

/** The supplied swan artwork follows the app preference, not just the OS theme. */
export default function SwanMark({ className = '', alt = '', onDarkSurface = false, forceWhite = false }: SwanMarkProps) {
  const dark = useSyncExternalStore(subscribeTheme, getTheme) === 'dark'
  const white = forceWhite || dark
  return (
    <span className={`inline-flex shrink-0 items-center justify-center ${onDarkSurface ? 'rounded-full' : ''} ${onDarkSurface && !white ? 'bg-bg' : ''} ${className}`}>
      <img
        src={white ? swanDark : swanLight}
        alt={alt}
        width={768}
        height={768}
        draggable={false}
        className={`block object-contain drop-shadow-sm ${onDarkSurface ? 'size-[76%]' : 'size-full'}`}
      />
    </span>
  )
}

