import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { EASE, MOTION_OK, gsap, useGSAP } from '../../lib/anim'

const selector = '[data-anim="content"], [data-anim="content-list"] > li, [data-anim="content-list"] > tr'

/** A scope per lazy route. Only new, explicitly labelled content participates; existing GSAP/CSS owners are untouched. */
export default function RouteMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  // Animate the committed route, not navigation attempts or search-param-only filters.
  // No transform on the route wrapper: fixed overlays and sticky layout keep their coordinate system.
  useLayoutEffect(() => {
    if (pathname === '/' || !window.matchMedia(MOTION_OK).matches) return
    const page = root.current?.firstElementChild
    if (!(page instanceof HTMLElement) || page.matches('[data-skeleton]') || typeof page.animate !== 'function') return
    const staff = pathname === '/admin' || pathname.startsWith('/admin/')
    const animation = page.animate([{ opacity: staff ? .28 : .62 }, { opacity: 1 }], { duration: staff ? 380 : 320, easing: 'cubic-bezier(.22,1,.36,1)' })
    const media = window.matchMedia(MOTION_OK)
    const cancel = () => animation.cancel()
    const focus = () => animation.cancel()
    media.addEventListener('change', cancel); page.addEventListener('focusin', focus)
    return () => { media.removeEventListener('change', cancel); page.removeEventListener('focusin', focus); animation.cancel() }
  }, [pathname])
  useGSAP(() => {
    const element = root.current
    if (!element) return
    const mm = gsap.matchMedia()
    mm.add(MOTION_OK, (context) => {
      const seen = new WeakSet<HTMLElement>()
      const active = new Set<HTMLElement>()
      const reveal = () => {
        const fresh = Array.from(element.querySelectorAll<HTMLElement>(selector)).filter(node => {
          if (seen.has(node) || !node.getClientRects().length || node.closest('[data-skeleton], [data-anim="landing-content"], [data-anim="hero-stage"]')) return false
          seen.add(node)
          return !node.contains(document.activeElement)
        })
        // When a section and its descendants mount together, only the outer section moves.
        const targets = fresh.filter(node => !fresh.some(parent => parent !== node && parent.contains(node)))
        if (!targets.length) return
        targets.forEach(node => active.add(node))
        context.add(() => gsap.from(targets, {
          opacity: 0.35, y: 10, duration: 0.45, ease: EASE,
          stagger: { amount: Math.min(0.25, (targets.length - 1) * 0.035) },
          clearProps: 'opacity,transform',
          onComplete: () => targets.forEach(node => active.delete(node)),
        }))
      }
      reveal()
      const observer = new MutationObserver(reveal)
      observer.observe(element, { childList: true, subtree: true })
      const focus = (event: FocusEvent) => {
        for (const node of active) {
          if (event.target instanceof Node && node.contains(event.target)) {
            gsap.killTweensOf(node)
            context.add(() => gsap.set(node, { clearProps: 'opacity,transform' }))
            active.delete(node)
          }
        }
      }
      element.addEventListener('focusin', focus)
      element.addEventListener('toggle', reveal, true)
      return () => {
        observer.disconnect()
        element.removeEventListener('focusin', focus)
        element.removeEventListener('toggle', reveal, true)
        active.clear()
      }
    })
    return () => mm.revert()
  }, { scope: root })
  return <div ref={root} className="contents">{children}</div>
}
