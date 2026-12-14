import { useSyncExternalStore } from 'react'

const query = '(prefers-reduced-motion: reduce)'
const subscribe = (onChange: () => void) => {
  const media = window.matchMedia(query)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}
const snapshot = () => window.matchMedia(query).matches
const serverSnapshot = () => true

/** Keep CSS-owned motion and decorative autoplay in sync with live OS preference changes. */
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot)
}
