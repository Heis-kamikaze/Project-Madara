# Animating Aradam with GSAP

Everything below was run in a real browser (Chromium) and passes the project's strict lint rules.

## 1. The idea

The app ships with **labels, not animations**. Wherever motion makes sense, an element carries
`data-anim="something"`. A label does nothing by itself. GSAP finds the element by its label:

```html
<h1 data-anim="reveal">…</h1>          →   gsap.from('[data-anim="reveal"]', { opacity: 0, y: 20 })
```

So the split is: **Tailwind/CSS = how things look. GSAP = how things move.** You never edit a page's
markup to add motion, you only add one `useGSAP` call that targets the labels.

## 2. Set up (once)

```powershell
npm install @gsap/react          # gsap itself is already installed
```

Copy `src/lib/anim.ts` from this zip. It registers the plugins once and exports what you need:

```ts
import { EASE, MOTION_OK, ScrollTrigger, gsap, useGSAP } from '../lib/anim'
```

In development it also puts `gsap` on `window`: type `gsap.globalTimeline.timeScale(0.2)` in the browser
console to watch **every** animation in slow motion (`1` restores normal speed).

## 3. Four rules that prevent 95% of bugs

1. **Always use `useGSAP` with a `scope`.** It cleans up when the component unmounts and survives React's
   dev double-run. `scope: ref` also means `'[data-anim="reveal"]'` only matches inside that component.
2. **One owner per property.** If GSAP animates `opacity` on an element, React/CSS must not also set `opacity`
   there (inline `style`, `transition-*`, state-toggled classes). Two owners = flicker and jumps.
3. **Wait for data.** Lists arrive after the page mounts. Animate when they exist:
   `dependencies: [ready]`, `revertOnUpdate: true`.
4. **Respect reduced motion.** Wrap animations in `gsap.matchMedia().add(MOTION_OK, …)`. (Verified: with the
   OS setting on, content is simply visible, nothing moves.)

Also: animate `opacity`, `x`/`y`, `scale`, `rotate` (cheap). Avoid `width`, `height`, `top`, `left` on lists.

## 4. The labels

| `data-anim` | Where | Good for |
|---|---|---|
| `reveal` | 11 pages (headings, key text) | fade/slide up on arrival |
| `stagger` | 9 lists/grids: Cart, Collection, Collections, Community, Inbox, Landing, Museum, Pieces, Team | children rising in one by one |
| `topbar` | Topbar | hide on scroll down, show on scroll up |
| `hero` | Landing, World | parallax / scale on scroll |
| `collection-intro` | Collection page | cover and story entrance |
| `closet`, `calendar` | Closet rail, booking calendar | item/day entrances |
| `search-overlay`, `search-results` | search | open/close, results appearing |
| `help`, `help-panel`, `message` | Help concierge, each chat bubble | sheet in/out, bubbles sliding in |
| `radial-menu`, `radial-backdrop`, `node` | hamburger menu (and landing circle menu) | **already animated by CSS** (see 6) |
| `intro-ring`, `intro-enter`, `hero-stage`, `landing-content` | landing intro | **already animated by CSS** (see 6) |

## 5. Recipes

### 5.1 Page entrance: reveal + stagger, once the data is there

```tsx
const root = useRef<HTMLElement>(null)
const ready = items.length > 0                       // the moment the data has arrived

useGSAP(
  () => {
    if (!ready) return
    const mm = gsap.matchMedia()
    mm.add(MOTION_OK, () => {
      gsap.from('[data-anim="reveal"]', { opacity: 0, y: 20, duration: 0.7, ease: EASE })
      gsap.from('[data-anim="stagger"] > li', { opacity: 0, y: 28, duration: 0.7, ease: EASE, stagger: 0.06 })
    })
    return () => mm.revert()
  },
  { scope: root, dependencies: [ready], revertOnUpdate: true },
)

return <section ref={root}> … </section>             // the ref goes on the page's outer element
```

`gsap.from` starts hidden and animates to the element's normal look, so the end state is always your CSS.
Because `useGSAP` runs before the browser paints, there is no flash of un-animated content.

### 5.2 Reveal as you scroll (long lists)

```tsx
useGSAP(
  () => {
    if (!ready) return
    const mm = gsap.matchMedia()
    mm.add(MOTION_OK, () => {
      const items = gsap.utils.toArray<HTMLElement>('[data-anim="stagger"] > li')
      gsap.set(items, { opacity: 0, y: 30 })
      ScrollTrigger.batch(items, {
        start: 'top 92%',
        once: true,
        onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 0.6, ease: EASE, stagger: 0.08, overwrite: true }),
      })
    })
    return () => mm.revert()
  },
  { scope: root, dependencies: [ready], revertOnUpdate: true },
)
```

Items below the fold stay hidden until they scroll into view, and rows that enter together stagger together.
If content above changes height after load (images arriving), call `ScrollTrigger.refresh()`.

### 5.3 Overlays that animate in **and out**

Conditionally rendered things (`{isOpen ? <Sheet/> : null}`) vanish the instant React unmounts them, so an exit
animation must run **before** that. `src/components/support/HelpOverlay.tsx` in this zip is the finished example:

```tsx
const root = useRef<HTMLDivElement>(null)

const { contextSafe } = useGSAP(
  () => {
    gsap.from('[data-anim="help"] > button', { opacity: 0, duration: 0.3 })                 // dimmed backdrop
    gsap.from('[data-anim="help-panel"]', { y: 40, opacity: 0, duration: 0.45, ease: EASE })
  },
  { scope: root },
)

const requestClose = contextSafe(() => {                       // use for EVERY way of closing
  gsap.to('[data-anim="help"] > button', { opacity: 0, duration: 0.25 })
  gsap.to('[data-anim="help-panel"]', { y: 40, opacity: 0, duration: 0.25, ease: 'power2.in', onComplete: onClose })
})

useOverlay(requestClose)                                        // Escape plays the exit too
// …and onClick={requestClose} on the backdrop and the close button
```

The trick: GSAP finishes first, **then** `onComplete` tells React to unmount. `contextSafe` is needed because
`requestClose` runs later (in a click), outside `useGSAP`'s setup. Verified for Escape, backdrop and close button.
The same recipe works for `search-overlay`.

### 5.4 Other ideas (same pattern, targeting the label)

* `topbar`: `ScrollTrigger.create({ onUpdate: (self) => gsap.to('[data-anim="topbar"]', { yPercent: self.direction === 1 ? -100 : 0 }) })`
* `message`: `gsap.from(newBubble, { y: 12, opacity: 0 })` for each new chat bubble
* `hero`: a gentle scale/parallax tied to scroll with `ScrollTrigger`'s `scrub: true`

## 6. What is already animated (and how not to fight it)

These are driven by CSS (inline styles + `transition`), so they work without GSAP:

* **`RadialMenu`**: the hamburger → circle morph, nodes fading in, backdrop.
* **`LandingPage`**: the full-screen intro, the video shrinking into place, fades.

Add GSAP to things that are *not* animated yet. If you ever want GSAP to take over one of these, do it per
property: delete that property from the inline `style` / `transition` in the component, then animate it with GSAP
(rule 2). Don't layer both.

## 7. Tailwind v4 + GSAP: centring is safe

Elements centred with `-translate-x-1/2 -translate-y-1/2` (the radial-menu labels, the circle menu) can be
animated with `scale`, `y`, `opacity`: GSAP folds Tailwind's `translate` into its own transform and the element
stays exactly centred (checked to the pixel against an un-animated copy). Two cautions:

* After GSAP touches an element, don't toggle translate/scale **classes** on it at runtime; GSAP owns the transform.
* To centre with GSAP itself, use `gsap.set(el, { xPercent: -50, yPercent: -50 })` first. `gsap.from({ xPercent: -50 })`
  animates *from* −50% to normal (off-centre), which is rarely what you want.

## 8. Checklist when something looks wrong

* Flicker or jumping → two owners of one property (rule 2).
* Nothing animates → the `ref`/`scope` is missing, or the list wasn't ready (rule 3).
* Runs twice in dev → expected in React StrictMode; `useGSAP` cleans up, so only one survives.
* Animates in the wrong place after a route change → pages are code-split and mount fresh each visit; keep the
  animation inside the page component (as above) instead of at app level.
* Use the slow-motion switch from section 2.
