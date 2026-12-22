# Aradam — Mobile menu, closet & staff workspace · Patch V6

## Apply the patch

This is an incremental patch for the luxury redesign with V2 (intro ring and yarn Earth), V3 (refinements) and V5 (pin alignment). It also works if the optional V4 pin appearance patch was applied before V5. It does not replace the introduction, World globe, purchase pins, location services, checkout, or payment logic. Back up your working tree or commit your changes first.

1. Extract the ZIP into a temporary directory.
2. Copy/merge the included `client` and `server` folders into the existing Aradam project root, replacing the included files only. Do **not** delete either existing folder. If you have customized one of the files, merge the changes rather than overwriting those customizations.
3. The new server route for community moderation must be deployed **before or together with** the updated client. No new environment variables, packages, database migration, or Firestore composite index are required; the hidden-post list reuses the existing `posts(status, publishedAt)` index.
4. From `server`, use your existing install/build/start workflow (`npm ci` if required; see `package.json`). From `client`, run `npm ci` if required, then `npm run build` and `npm run dev` for local verification. Deploy using the project's existing infrastructure after staging acceptance.

## Implemented changes

### Mobile navigation

- Native modal drawer with separate 420 ms entrance and 280 ms exit, dimmed backdrop, scroll containment, full safe-area support, and reduced-motion fallback.
- Branded header, circular close button, numbered editorial navigation, active links, separate membership and client-services links.
- Escape, close, link navigation, focus return and desktop-resize cleanup. Navigation follows the exit transition; modified clicks keep normal browser behavior. Existing introductory ring is unchanged.

### Closet

- Editorial personal wardrobe with large photographic cards, source and verification labels, production status, favourites, counts, and a dedicated authentication panel.
- One, two, or three-column grid based on available width. Clear empty/filter/error states. Existing authentication routes and private customer data remain unchanged.
- Detail page uses a responsive gallery and information panel; private notes retain their draft across unrelated favourite updates. Existing QR verification, favourites and note APIs retained.

### Staff workspace

- Permission-aware grouped desktop navigation and native mobile section picker. The workspace navigation stays visible while lazy admin section content loads.
- Section fades, animated new content and edit forms, responsive record cards, operational summaries, table-to-card mobile layouts with labelled cells, restrained typography and action styling.
- Collections/pieces: clear creation actions, draft-only deletion, pending action protection, and empty states. Published/archived catalogue deletion remains prohibited by the existing server policy.
- Museum/team/community: clearer records, distinct destructive controls, confirmation with explicit cancel, edit/delete mutual exclusion where relevant, and loading/empty states.
- Community: moderator-only Published/Hidden lists, Restore and Delete. Hidden list is authenticated, no-store, current-role and token-revocation checked, and cache-isolated by user. Public list remains published-only. Post deletion uses Firestore recursive deletion so comments beyond the old 450-comment cap are included. Verify this on staging, including existing authorization and error handling.
- Landing configuration: remove a saved poster or video from the form, then save the configuration. This removes the reference, not the media asset from Cloudinary.
- Orders/consultations/support: more readable record summaries, status/action alignment, mobile wrapping, stable consultation expansion, and non-destructive operational states. Issued QR codes, paid orders, customer accounts, audit logs, and consultation/support history deliberately have no hard-delete controls.
- Existing piece map and support conversation sheet retain their original functional controls. No World marker styling or geometry has been changed.

### Loading states

Closet gallery, closet detail, admin forms, admin table/card rows, QR cards, support conversations, consultations, orders, editorial records, and route navigation use content-shaped skeletons. Reduced-motion settings are respected. Skeleton counts are placeholders, not predictions of real data counts.

## Validation performed

- 11 client and 8 server dependency-light regression suites passed (including new `workspace-v6` and `community-moderation` tests). Firebase operations are mocked in the relevant server tests.
- 264 TypeScript/TSX modules transpiled with zero syntax errors. This is **not** a full dependency-resolved type check.
- 24 Chromium layout fixture checks at 320, 375, 430, 768, 1024 and 1440 px. Verified viewport overflow, closet grid columns, staff navigation breakpoint, responsive tables, menu bounds and reduced-motion behavior; also verified CSS entrance/exit animation names. Fixtures use compiled actual component markup with mocked data/dependencies and locally available Tailwind, not the running Vite app.
- A full npm installation and production build could not be verified because registry DNS access failed (`EAI_AGAIN registry.npmjs.org`). Real Firebase, live deletion, browser routing, iOS Safari, and all page content combinations still require staging checks. The new tests do not substitute for full integration tests.

## Staging acceptance checklist

- [ ] Mobile menu opens and closes smoothly at 320/375/430px; close button, Escape, links, browser back and rotation behave correctly; focus is restored. Verify intro-ring still appears and functions as before.
- [ ] Closet cards show real product imagery, title, favourite, status, verification and added date. Verify filtering, empty states, favourite updates, notes, authentication code form and loading/failed media states.
- [ ] Desktop and mobile admin navigation preserve permissions and show the correct section during transitions. Verify edit forms, all filter states, long names/IDs, QR print, staff support sheet and responsive tables.
- [ ] Try deleting a disposable draft piece, empty draft collection, team profile, museum entry and test community post in staging. Verify cancelling does not mutate, repeated clicks are prevented while pending, unauthorized requests fail and failed requests leave records visible. Check draft collections with linked pieces cannot be deleted.
- [ ] Hide/restore/delete a disposable community post. Confirm a signed-out visitor cannot list hidden posts, revoked/demoted staff cannot read hidden posts and recursive deletion removes all test comments.
- [ ] Verify existing paid orders, issued QR codes, historical logs, users and support/consultation records remain intact. Do not test destructive actions on production records.
- [ ] Check skeletons with throttled network and reduced-motion mode. Test both light and dark themes, desktop/tablet/mobile and iOS Safari.
- [ ] Run full dependency-resolved build, type checks and live integration tests. Confirm World pins and location flows remain unchanged before deployment.

## Replacement paths

All paths are relative to the existing project root. Every file in this archive is a replacement or addition; unrelated files are not included.

- `client/src/api/community.ts` (replace)
- `client/src/auth/AuthProvider.tsx` (replace)
- `client/src/components/layout/AdminLayout.tsx` (replace)
- `client/src/components/layout/HouseMenu.tsx` (replace)
- `client/src/components/layout/RootLayout.tsx` (replace)
- `client/src/components/layout/RouteLoading.tsx` (replace)
- `client/src/components/layout/RouteMotion.tsx` (replace)
- `client/src/components/ui/AdminRecord.tsx` (add)
- `client/src/components/ui/Loading.tsx` (replace)
- `client/src/index.css` (replace)
- `client/src/lib/atelierConfirm.ts` (replace)
- `client/src/lib/routeSkeleton.ts` (replace)
- `client/src/pages/ClosetItemPage.tsx` (replace)
- `client/src/pages/ClosetPage.tsx` (replace)
- `client/src/pages/admin/AdminAuditPage.tsx` (replace)
- `client/src/pages/admin/AdminAuthenticityPage.tsx` (replace)
- `client/src/pages/admin/AdminCollectionFormPage.tsx` (replace)
- `client/src/pages/admin/AdminCollectionsPage.tsx` (replace)
- `client/src/pages/admin/AdminCommunityPage.tsx` (replace)
- `client/src/pages/admin/AdminConsultationsPage.tsx` (replace)
- `client/src/pages/admin/AdminCustomPiecesPage.tsx` (replace)
- `client/src/pages/admin/AdminMessagesPage.tsx` (replace)
- `client/src/pages/admin/AdminMuseumPage.tsx` (replace)
- `client/src/pages/admin/AdminOrdersPage.tsx` (replace)
- `client/src/pages/admin/AdminProductFormPage.tsx` (replace)
- `client/src/pages/admin/AdminProductsPage.tsx` (replace)
- `client/src/pages/admin/AdminSitePage.tsx` (replace)
- `client/src/pages/admin/AdminSupportPage.tsx` (replace)
- `client/src/pages/admin/AdminTeamPage.tsx` (replace)
- `client/src/pages/admin/AdminUsersPage.tsx` (replace)
- `client/src/styles/workspace-v6.css` (add)
- `client/tests/skeleton-motion.test.cjs` (replace)
- `client/tests/workspace-v6.test.cjs` (add)
- `server/src/modules/community/community.routes.ts` (replace)
- `server/src/modules/community/community.service.ts` (replace)
- `server/tests/community-moderation.test.cjs` (add)
