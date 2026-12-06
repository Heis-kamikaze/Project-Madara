import { useRef } from 'react'
import { EASE, MOTION_OK, ScrollTrigger, gsap, useGSAP } from './anim'

type Options = {
  /** Changes when the labelled heading/hero actually exists or changes identity. */
  revealKey?: string | boolean
  /** Changes when the ordered list of rendered items changes (not on each render). */
  listKey?: string | false
  scroll?: boolean
  collectionIntro?: boolean
  closet?: boolean
  hero?: 'landing' | 'world'
}

/** Local to each page; never selects labels in a different route or overlay. */
export function usePageMotion<T extends HTMLElement = HTMLElement>({ revealKey = true, listKey = false, scroll = false, collectionIntro = false, closet = false, hero }: Options = {}) {
  const root = useRef<T>(null)
  const revealed = useRef(new WeakSet<HTMLElement>())

  useGSAP(() => {
    if (!revealKey || !root.current) return
    const el = root.current
    const mm = gsap.matchMedia()
    mm.add(MOTION_OK, () => {
      // The collection's heading is part of its story entrance; don't tween it twice.
      const headings = el.querySelectorAll<HTMLElement>('[data-anim="reveal"]')
      const reveal = Array.from(headings).filter((node) => !collectionIntro || !node.closest('[data-anim="collection-intro"]'))
      if (reveal.length) gsap.from(reveal, { opacity: 0, y: 20, duration: 0.7, ease: EASE, stagger: 0.08 })
      if (collectionIntro) {
        const intro = el.querySelectorAll('[data-anim="collection-intro"] > *')
        if (intro.length) gsap.from(intro, { opacity: 0, y: 24, duration: 0.75, ease: EASE, stagger: 0.12 })
      }
      if (hero) {
        const frame = el.querySelector<HTMLElement>('[data-anim="hero"]')
        // Animate the outer slot (Landing) or the map artwork (World), not the CSS-owned video transform.
        const target = hero === 'landing' ? frame : frame?.querySelector<HTMLElement>('[data-map]')
        if (frame && target) {
          gsap.to(target, {
            y: hero === 'landing' ? 12 : 10,
            scale: 0.985,
            ease: 'none',
            scrollTrigger: { trigger: frame, start: 'top top', end: 'bottom top', scrub: true, invalidateOnRefresh: true },
          })
        }
      }
    })
    return () => mm.revert()
  }, { scope: root, dependencies: [revealKey, collectionIntro, hero], revertOnUpdate: true })

  useGSAP(() => {
    if (listKey === false || !root.current) return
    const el = root.current
    const mm = gsap.matchMedia()
    mm.add(MOTION_OK, (context) => {
      const selector = closet ? '[data-anim="closet"] li' : '[data-anim="stagger"] > li'
      const items = Array.from(el.querySelectorAll<HTMLElement>(selector)).filter(item => !revealed.current.has(item))
      if (!items.length) return
      if (!scroll) {
        gsap.from(items, { opacity: 0.35, y: closet ? 12 : 28, duration: 0.6, ease: EASE, stagger: { amount: Math.min(0.45, (items.length - 1) * 0.06) }, onComplete: () => items.forEach(item => revealed.current.add(item)) })
        return
      }
      const visible = items.filter((item) => item.getBoundingClientRect().top < window.innerHeight * 0.92)
      const pending = items.filter((item) => !visible.includes(item))
      if (visible.length) gsap.from(visible, { opacity: 0.35, y: 28, duration: 0.65, ease: EASE, stagger: { amount: Math.min(0.4, (visible.length - 1) * 0.06) }, onComplete: () => visible.forEach(item => revealed.current.add(item)) })
      if (!pending.length) return
      gsap.set(pending, { opacity: 0, y: 30 })
      const waiting = new Set(pending)
      const enter = (batch: Element[]) => {
        const next = batch.filter((item): item is HTMLElement => item instanceof HTMLElement && waiting.delete(item))
        if (next.length) context.add(() => gsap.to(next, { opacity: 1, y: 0, duration: 0.6, ease: EASE, stagger: { amount: Math.min(0.4, (next.length - 1) * 0.08) }, overwrite: true, onComplete: () => next.forEach(item => revealed.current.add(item)) }))
      }
      const triggers = ScrollTrigger.batch(pending, { start: 'top 92%', once: true, onEnter: enter })
      // Keyboard focus must never land on an invisible card.
      const focus = (event: FocusEvent) => {
        const item = event.target instanceof Element ? event.target.closest<HTMLElement>(selector) : null
        if (item && waiting.delete(item)) {
          revealed.current.add(item)
          context.add(() => gsap.set(item, { opacity: 1, y: 0, overwrite: true }))
        }
      }
      const refresh = () => ScrollTrigger.refresh()
      el.addEventListener('focusin', focus)
      el.addEventListener('load', refresh, true)
      return () => {
        el.removeEventListener('focusin', focus)
        el.removeEventListener('load', refresh, true)
        triggers.forEach((trigger) => trigger.kill())
        waiting.clear()
      }
    })
    return () => mm.revert()
  }, { scope: root, dependencies: [listKey, scroll, closet], revertOnUpdate: true })

  return root
}
