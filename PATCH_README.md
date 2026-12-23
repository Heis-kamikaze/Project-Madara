# Aradam project update

## Apply
Run from the project root (the directory containing `client/` and `server/`):

```sh
git apply --check aradam-project-update.patch
git apply aradam-project-update.patch
```

If you do not use Git, the patch is still a standard unified diff; alternatively copy the changed files from the `files/` folder in the patch bundle, retaining their relative paths. Do not copy both if you have already applied the patch. Review changes before deploying. No dependency or Firestore index manifest changes are required by this patch.

## Changes
- Globe: direct drag batched per animation frame, velocity-based bounded cubic ease-out on release, no inertia after a pause or pointer cancellation, reduced-motion preference, lower canvas rendering resolution while moving and full resolution when settled. Horizontal trackpad and Shift+wheel rotate; ordinary vertical wheel continues to scroll the page. Existing controls and pin anchors are retained.
- Topbar: borderless header controls, condensed desktop spacing and mobile layout, signed-in mobile inbox link and unread indicator using existing unread query, accessible names and focus treatments.
- Catalog: delete actions on list and edit screens for owner/admin only, in all catalog states. Server checks the role independently. Physical deletion of a piece is blocked if any order (including cancelled/unpaid) or claimed/unclaimed authenticity code references it. Physical deletion of a collection is blocked if any piece or historical order references it; move/delete pieces individually. No cascading delete, no storage/media cleanup. A deleted featured collection is cleared from landing settings transactionally. Existing archive and restore remain available. Missing IDs return 404 and conflicts return actionable 409 errors. Product creation, order creation, code creation and featured-collection assignment now read affected records within the same transactions as their writes to prevent deletion races. Existing local carts may contain stale entries; order creation rejects missing products rather than charging for them; customers can remove them from their bags.
- Loading: route-aware catalog cards, collection cards, membership lists, inbox, auth forms, consultation booking, article/support pages, hero, registry and upload preview placeholders. Existing detailed and admin skeletons are retained and adjusted for responsive geometry. Optional content and unknown counts are approximated; no fabricated data is displayed.

## Verification
All 21 supplied client/server test scripts passed using global TypeScript and Node type definitions (12 client, 9 server), including expanded deletion, globe easing, and skeleton tests. The skeleton test checks 53 variants and 34 route mappings. The patch was applied successfully to a clean copy of the uploaded source. `git diff --check` passed.

Full dependency installation/build and live browser/Firebase verification were not completed: dependencies are not bundled, and the offline npm cache is missing required packages. Run the following in an environment with access to the package registry and supported Node version:

```sh
cd client && npm ci && npm run build
cd ../server && npm ci && npm run typecheck && npm run build
```

Manual staging checks: 320/375/768/1024px widths and desktop; signed-in/out header, unread status after marking messages read, keyboard focus; globe flick, slow drag, cancellation, reduced-motion, horizontal trackpad and normal page scrolling; throttled network loading before actual page renders; delete as owner/admin/manager/editor/customer, both list and edit flows, linked/empty collections, featured cleanup, order and code conflicts, and simultaneous creation/deletion against a Firestore emulator. Do not test destructive actions against production data.

## Implementation tradeoff
Legacy orders embed references inside `items`, so the deletion check currently reads projected order item documents in a transaction rather than relying on a new, unbackfilled index. This preserves historical references, but cost/latency and Firestore transaction limits need consideration for large order histories. At scale, introduce and backfill indexed catalog-reference records before switching to indexed lookups. If a read fails, the deletion transaction fails closed. Uploaded media is intentionally retained because it may be shared or referenced by historical content.
