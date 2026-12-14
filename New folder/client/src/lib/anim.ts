import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'

// Register once, here, so every file can simply `import { gsap, useGSAP } from '../lib/anim'`.
gsap.registerPlugin(useGSAP, ScrollTrigger)

export { gsap, ScrollTrigger, useGSAP }

// Development only: lets you type `gsap.globalTimeline.timeScale(0.2)` in the browser console to
// watch every animation in slow motion (use 1 to go back to normal speed).
if (import.meta.env.DEV) Object.assign(window, { gsap })

/** The house easing: quick start, long gentle landing. Matches the radial menu's CSS curve. */
export const EASE = 'power3.out'

/** The media query for "the visitor has NOT asked for reduced motion". */
export const MOTION_OK = '(prefers-reduced-motion: no-preference)'
