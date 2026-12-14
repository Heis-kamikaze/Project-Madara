# Aradam — animation integration

The previous animation integration is now merged into this complete client, with its original package manifest, router, styles, API, auth, cart, and hooks. Both `gsap` and `@gsap/react` were already declared and locked in the uploaded full client. No dependency versions were changed.

See `INTEGRATION_VALIDATION.md` for current validation results and run instructions.

## Changes

- `lib/usePageMotion.ts`: shared, page-local `useGSAP` scopes, `MOTION_OK` match media cleanup, separate heading/hero and data-driven list lifecycles. Lists reinitialize when their ordered item identities change, not when unrelated state changes. Scroll batches are used for long grids and feeds; image loads refresh ScrollTrigger, and focusing a waiting card makes it visible.
- Heading reveals: About, CheckoutComplete (paid state), ClosetItem, Login, NewConsultation, Post, Product, Register and Verify. Collection uses a coordinated cover/story reveal instead of animating the nested heading twice. Landing reveals after its existing intro ends.
- Staggered lists: Cart, Collection (horizontal rail), Collections, Community, Inbox, Landing, Museum, Pieces and Team. Closet rail items rise in independently of selection changes. List identity changes (filters, pagination, additions/removals) can replay list entrances.
- Landing and World: subtle scroll-scrubbed movement/scale, on the outer hero slot and map artwork respectively. The CSS-owned Landing video morph, intro ring and content transitions are preserved. Landing's intro ring also respects its existing reduced-motion setting.
- CalendarPicker: day entrance on initial mount and month changes, not selection changes.
- SearchBox: panel entrance plus staggered rows when results arrive or change. SearchOverlay, HelpOverlay and the separate MenuOverlay use `lib/useOverlayMotion.ts` for enter and exit; close, Escape and applicable backdrop/navigation paths use the same guarded close callback. RadialMenu's existing morph and nodes remain CSS-driven.
- ChatThread: only newly inserted bubbles animate after initial history, rather than replaying on polling. This also covers the admin support view where the component is reused.
- Topbar: hides on downward scroll, shows on upward scroll, and stays visible during menu/search interaction or keyboard focus. The header transform is cleared when shown to preserve fixed-position radial menu geometry. The radial backdrop respects reduced motion.
- No changes to archived pages or unlabeled admin/public page markup. No new blanket app-level animations or business/API changes.

## Validation

See `INTEGRATION_VALIDATION.md` for the results on the full client source. Full dependency installation, project type checking, lint, production bundling and live GSAP interaction testing remain blocked in this environment.

## Browser acceptance checklist (run in your complete app)

1. Visit every affected page with normal motion; test both immediate and delayed API results, empty lists, route changes and React StrictMode.
2. Scroll long grids, filter/sort and load more; confirm cards appear and keyboard focus never lands on a hidden pending card.
3. Test desktop and mobile topbar scroll, radial open/close during scrolling and navigation, and search while scrolling. Confirm no clipping or shifted radial nodes.
4. Open and close search/help/menu using buttons, Escape and applicable backdrop; double-click close and navigate from search results. Confirm exit finishes and scroll/focus behavior is restored by the app's existing overlay hook.
5. Change calendar month, select a day, send chat messages, and wait for polling; verify only intended elements animate.
6. Test the Landing intro and revisits, and both heroes while scrolling. Check the World map container if a map library is integrated separately.
7. Enable reduced motion in browser/OS; GSAP entrances, scroll movement and exits should be skipped, with content visible. Existing video playback is unchanged.
8. In development, use `gsap.globalTimeline.timeScale(0.2)` in the console to inspect GSAP motion, and `gsap.globalTimeline.timeScale(1)` to restore speed.
