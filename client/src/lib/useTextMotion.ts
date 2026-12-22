import { useEffect, useRef } from 'react'

const target = 'h1,h2,h3,h4,p,span,strong,small,dd,dt,output,button,[role="status"],[role="alert"],[aria-live]'
const excluded = '[data-skeleton], .aradam-skeleton, [data-anim="intro-ring"], [data-anim="hero-stage"], [data-motion-static], [contenteditable="true"], input, textarea, select, svg, canvas, .sr-only'
const ease = 'cubic-bezier(.22,1,.36,1)'

/** Fade only changed text, without replacing DOM, resetting focus, or animating typed fields. */
export function useTextMotion<T extends HTMLElement>() {
  const root = useRef<T>(null)
  useEffect(() => {
    const host = root.current
    if (!host || typeof Element.prototype.animate !== 'function') return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const active = new Map<Element, Animation>()
    const clear = () => { active.forEach(animation => animation.cancel()); active.clear() }
    const observer = new MutationObserver(records => {
      if (motion.matches || document.documentElement.hasAttribute('data-intro')) return
      const candidates = new Set<Element>()
      for (const record of records) {
        const node = record.target.nodeType === Node.TEXT_NODE ? record.target.parentElement : record.target instanceof Element ? record.target : null
        // A React text replacement may be reported as childList instead of characterData.
        const changedText = record.type === 'characterData' || [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)].some(n => n.nodeType === Node.TEXT_NODE && !!n.textContent?.trim())
        if (!node || !changedText) continue
        const element = node.closest(target)
        if (!element || !host.contains(element) || element.closest(excluded) || !element.textContent?.trim() || !element.getClientRects().length || element.contains(document.activeElement)) continue
        // Do not animate a container containing a form, a nested control or an entire article.
        if (element.querySelector('input, textarea, select, button, a, h1, h2, h3, p, [contenteditable]')) continue
        candidates.add(element)
      }
      for (const element of candidates) {
        if ([...candidates].some(other => other !== element && element.contains(other))) continue
        active.get(element)?.cancel()
        const animation = element.animate([{ opacity: .48 }, { opacity: 1 }], { duration: 270, easing: ease })
        active.set(element, animation)
        const done = () => { if (active.get(element) === animation) active.delete(element) }
        animation.onfinish = done; animation.oncancel = done
      }
    })
    observer.observe(host, { subtree: true, characterData: true, childList: true })
    const focus = (event: FocusEvent) => { if (event.target instanceof Node) for (const [el, animation] of active) if (el.contains(event.target)) animation.cancel() }
    host.addEventListener('focusin', focus)
    motion.addEventListener('change', clear)
    return () => { observer.disconnect(); host.removeEventListener('focusin', focus); motion.removeEventListener('change', clear); clear() }
  }, [])
  return root
}
