import { useRef } from 'react'
import { EASE, MOTION_OK, gsap, useGSAP } from './anim'

type Kind = 'help' | 'search' | 'menu'

/** Keep the overlay mounted until its exit finishes, including Escape and backdrop dismissal. */
export function useOverlayMotion(kind: Kind, onClose: () => void) {
  const root = useRef<HTMLDivElement>(null)
  const closing = useRef(false)
  const { contextSafe } = useGSAP(() => {
    const el = root.current
    if (!el) return
    const mm = gsap.matchMedia()
    mm.add(MOTION_OK, () => {
      if (kind === 'help') {
        gsap.from(el.querySelectorAll(':scope > button'), { opacity: 0, duration: 0.3 })
        gsap.from(el.querySelectorAll('[data-anim="help-panel"]'), { y: 40, opacity: 0, duration: 0.45, ease: EASE })
      } else {
        gsap.from(el, { opacity: 0, duration: 0.3, ease: EASE })
        if (el.firstElementChild) gsap.from(el.firstElementChild, { y: 18, duration: 0.45, ease: EASE })
        if (kind === 'menu') gsap.from(el.querySelectorAll('[data-anim="donut"] [data-anim="node"]'), { opacity: 0, duration: 0.45, ease: EASE, stagger: 0.05 })
      }
    })
    return () => mm.revert()
  }, { scope: root })

  const requestClose = contextSafe(() => {
    if (closing.current) return
    closing.current = true
    const el = root.current
    if (!el || !window.matchMedia(MOTION_OK).matches) {
      onClose()
      return
    }
    const timeline = gsap.timeline({ onComplete: onClose, defaults: { duration: 0.25, ease: 'power2.in', overwrite: true } })
    if (kind === 'help') {
      timeline.to(el.querySelectorAll(':scope > button'), { opacity: 0 }, 0)
      timeline.to(el.querySelectorAll('[data-anim="help-panel"]'), { y: 40, opacity: 0 }, 0)
    } else {
      timeline.to(el, { opacity: 0 }, 0)
      if (el.firstElementChild) timeline.to(el.firstElementChild, { y: 18 }, 0)
    }
  })
  return { root, requestClose }
}
