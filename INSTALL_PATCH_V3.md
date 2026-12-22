# Aradam — Refinements patch V3

## Installation
Apply over the existing Aradam Luxury Redesign **with the V2 Intro Ring & Yarn patch already installed**. Commit or back up your current work. Extract this ZIP and merge its `client/` directory into the project root (the directory containing `client/` and `server/`). Replace the matching files; preserve other files. If you have edited a listed file since V2, merge your changes rather than blindly overwriting it. No deletions, new npm dependencies, backend changes, database migrations or environment variables are required. The intro ring, existing yarn texture, privacy boundary and location API remain intact.

From the project root:

```bash
cd client
npm ci # only if dependencies are not already installed
npm run build
npm run dev
```

## Changes and design choices
- Individual collection pages use an editorial article layout: headline, date, cover, caption, story paragraphs with drop cap, and a separate collection pieces section.
- Archived singles carry an explicit Archived overlay with lock icon, including pieces in archived collections. Existing purchase restrictions remain in place.
- Shared eased route entrances, text updates, media loading, skeleton appearance, dialog opening and interactive controls; reduced-motion preference and focus are respected. Existing intro behavior is retained.
- Route-specific content-shaped placeholders (27 skeleton variants, 28 route patterns) and matching local skeletons.
- Responsive grids, controls, typography, icon alignment and border shapes, plus scrolling wrappers for wide admin tables.
- World markers use shaded, dimensional SVG pins (not separate 3D mesh objects). Each location shows one pin per purchase up to three. Counts greater than three show three pins with the **total purchase count** above the group (not the excess). The geographic anchor and existing purchase-location data are preserved. Globe rotation/zoom control updates ease toward their target; direct drag stays responsive.

## Validation and limitations
All 10 dependency-light client regression suites passed, including new refinement tests. The shared stylesheet compiled using the available Tailwind compiler. Static browser fixtures assembled from the updated collection, collection skeleton, World and World skeleton components were checked in Chromium at widths 320, 375, 768, 1024 and 1440 px (20 checks); none had horizontal document overflow. These fixtures use mock data, not the live routed app. Full npm dependency installation was blocked by registry access, so a full production build, TypeScript semantic typecheck, end-to-end browser navigation and live integration remain unverified. Do not treat this as production acceptance.

### Staging acceptance checks
1. Open the intro ring in a new browser session; verify all destinations and entry animation. Navigate away and back, including browser back/forward.
2. Open a collection with a long story, a short story, no cover, and archived pieces; check layout and text wrapping. Check collection and singles filters, archive overlays and purchase restrictions.
3. Throttle the network; compare each route skeleton to its loaded content. Check loading errors, empty data, modal opening, text updates and keyboard focus. Enable reduced motion and verify animations are reduced.
4. Check phones, tablets, desktop and wide screens at 320/375/768/1024/1440 px; inspect portrait and landscape layouts, admin table scrolling and all touch controls.
5. In World, test locations with 1, 2, 3, 4 and larger purchase counts. Verify totals appear only above three, pins stay anchored during drag/zoom, hidden-side pins do not appear through the globe and clicking a location retains its original behavior. Verify public/staff location privacy and refresh using live data.
6. Run all client regression tests (`node tests/refinements.test.cjs` and the remaining `tests/*.cjs` suites), then build and test the deployed staging app.

## Included files
- `client/src/components/layout/RootLayout.tsx`
- `client/src/components/layout/RouteLoading.tsx`
- `client/src/components/layout/RouteMotion.tsx`
- `client/src/components/layout/Topbar.tsx`
- `client/src/components/map/PurchasePin.tsx`
- `client/src/components/map/YarnGlobe.tsx`
- `client/src/components/ui/IconButton.tsx`
- `client/src/components/ui/Loading.tsx`
- `client/src/components/ui/Media.tsx`
- `client/src/components/ui/SkeletonImage.tsx`
- `client/src/components/ui/SkeletonVideo.tsx`
- `client/src/index.css`
- `client/src/lib/globe.ts`
- `client/src/lib/purchasePins.ts`
- `client/src/lib/routeSkeleton.ts`
- `client/src/lib/useTextMotion.ts`
- `client/src/pages/AccountPage.tsx`
- `client/src/pages/CheckoutPage.tsx`
- `client/src/pages/ClosetPage.tsx`
- `client/src/pages/CollectionPage.tsx`
- `client/src/pages/ConsultationPage.tsx`
- `client/src/pages/LandingPage.tsx`
- `client/src/pages/OrderPage.tsx`
- `client/src/pages/PiecesPage.tsx`
- `client/src/pages/PostPage.tsx`
- `client/src/pages/ProductPage.tsx`
- `client/src/pages/WorldPage.tsx`
- `client/src/pages/admin/AdminAuditPage.tsx`
- `client/src/pages/admin/AdminCollectionsPage.tsx`
- `client/src/pages/admin/AdminProductsPage.tsx`
- `client/src/pages/admin/AdminUsersPage.tsx`
- `client/src/styles/refinements.css`
- `client/tests/map-landing.test.cjs`
- `client/tests/refinements.test.cjs`
- `client/tests/skeleton-motion.test.cjs`
