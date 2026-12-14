# Aradam — skeletons and application-wide motion

## Merge

Extract these files over the root of the client **after** the animation/dark-mode, order-map and Atelier upgrade patches. This is a change-only archive, not an independent runnable project. No server, package manifest, lockfile, configuration, environment, or production data changes are required. No dependency was added.

Use Node 24.12+ (the locked Firebase packages require it), then:

```sh
npm ci
node tests/skeleton-motion.test.cjs
node tests/order-map.test.cjs
node tests/toast.test.cjs
npm run lint
npm run build
npm run dev
```

## Skeletons

- `src/components/ui/Loading.tsx`: sixteen layout variants, plus skeleton table rows, inline blocks and pending labels. Theme tokens automatically support light/dark and intentionally dark surfaces. Status descriptions are screen-reader-only; errors, empty results, success messages and real action names remain visible when not busy.
- `src/lib/routeSkeleton.ts`, `RouteLoading.tsx`, router, guards and `RootLayout`: route-appropriate skeletons on first lazy load, navigation and access checks. Pending navigation keeps the previous outlet mounted but hidden until the new route commits, so it does not discard form state merely because a navigation is pending.
- `SkeletonImage.tsx`, `SkeletonVideo.tsx`: preserve native media markup and show a placeholder during an image request or video without a poster. Loaded or failed media stops pulsing. Existing image sizing and native error/alt behavior are retained. Posters remain visible where supplied.
- Public catalogues and collection rail, details, landing, account, orders, bookings, inbox, concierge, checkout and verification, search, map and admin data all receive loading treatment. Admin tables preserve their headers/columns. Pagination, uploads and existing pending action buttons have compact skeleton feedback; existing results are retained during pagination and ordinary background refetching. Skeletons are decorative, never fake interactive controls.

## Motion

- `RouteMotion.tsx` is a separate scoped boundary for each lazy page. It animates only explicit `data-anim="content"` headings/sections and direct children of `data-anim="content-list"` lists/tables. New DOM nodes animate after their data arrives, not on routine polling. It skips skeleton nodes, invisible/closed content and focused controls, avoids nested entrance duplication, cleans up GSAP context and observers on unmount, and follows `MOTION_OK`.
- `usePageMotion.ts` preserves earlier reveal, collection, rail, scroll-batch and landing hero behavior. Completed list items are tracked by DOM identity so appending results does not reanimate the entire list. New items still animate. Existing labels remain owned by their existing scoped hooks.
- Motion source coverage: all 48 distinct lazy page modules plus the forbidden and route-error fallbacks. Additional admin coverage includes overview, catalogue tables, orders, consultations, custom pieces, QR registry, piece map, customer messages, support, museum, community, team, site, users and audit. Existing customer catalogue, landing, login, registration, new consultation, payment, closet, verify, team and World motion stays in place.
- Existing topbar, search, chat, help/menu/search overlays and calendar retain GSAP. CSS owns the radial and landing intro morphs and toast motion; the new route boundary doesn't target them. `useReducedMotion` keeps CSS-owned intro and radial behavior live, and disables decorative hero autoplay for reduced-motion users. Skeleton pulsing and transitions stop in reduced motion. Interactive map canvas/markers and controls are intentionally stable rather than shifted under the pointer. Static nav/footer controls, errors, and archived components do not require decorative movement.

## Verified in this environment

- TypeScript syntax parse: 172 files; 625 relative imports resolved. This is not a full typecheck.
- Dependency-light tests evaluate the actual transpiled skeleton TSX using a minimal JSX factory: all 16 variants, table-row counts, visually hidden loading text, pending label, 19 route mappings. Static route audit covers 48 lazy page modules and scoped/reduced-motion contracts.
- Existing order-map and toast store regression tests passed.
- Isolated Chromium CSS test passed for semantic light/dark colors, dark-only surfaces, pending-button contrast and reduced-motion pulse suppression. It tested actual CSS extracted from the project; it did not render the complete React app.
- Offline `npm ci` failed with ENOTCACHED, registry DNS resolution unavailable. Installed Node is 22.16.0, below the locked Firebase packages' required 24.12.0. Full typecheck, production build, lint, real GSAP runtime and end-to-end browser validation were not possible. No live Firebase calls were made.

## Browser acceptance checklist after dependency installation

1. DevTools Network: Slow 3G; disable cache; hard reload representative routes (`/`, `/pieces`, `/collections`, product detail, `/account`, `/world`, `/admin/piece-map`). Check the appropriate skeleton, then content replaces it with no residual loading text. For maps, confirm only a placeholder is shown until the query resolves.
2. Navigate across lazy routes and back; confirm route placeholders, scroll restoration and cancelled navigation preserve state. Check empty results, errors, expired auth, and permission-denied states do not remain indefinitely in skeletons. Verify cached data stays visible while refetching.
3. Load additional results, search, upload a file, submit/complete payment in a test environment, and send a test support message. Confirm button dimensions, disabled states, notification behavior and new-row/message animation. Check image errors and loading posters.
4. Test the mobile radial menu and desktop header, search/help overlay open/close via Escape and backdrop, calendar month changes, and landing intro. Confirm no motion conflict with existing CSS; do not move the interactive map on scroll.
5. Switch light/dark, enable reduced motion before reload and during the session; skeletons should remain static, content visible, GSAP contexts revert, CSS morphs stop, and decorative hero autoplay stops. Tab through delayed cards; focus must not remain on invisible content.
6. For animation debugging in development: `gsap.globalTimeline.timeScale(0.2)`; reset with `gsap.globalTimeline.timeScale(1)`.
