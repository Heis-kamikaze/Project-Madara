# Aradam — Catalog actions + archive restoration (combined V7)

This supersedes the original V7 catalog-actions patch. Apply directly over V6 or over the original V7. It contains the complete original catalog actions plus archive restoration; no earlier V7 download is necessary. Merge the included client and server directories into the corresponding project directories, replacing the listed files. Do not delete the original directories. Merge local customizations if any. Deploy server first or alongside client; the old server will reject the new collection restoration fields. No new packages, Firestore indexes, or database migrations are required. Keep the existing archive-collections scheduler configured.

## Admin workflow
- Draft collections: Edit, Publish, Delete (empty drafts only). Active collections: Edit, Archive. Archived collections: Edit, Restore.
- Draft pieces: Edit, Publish, Delete. Active and sold-out pieces: Edit, Archive. Archived pieces: Edit, Restore.
- A collection whose availability window has expired cannot restore without a valid future end date or an explicitly cleared end date. Restore in the list opens its edit page when the window has ended.
- Open an archived collection, move Available until forward to a date later than now and later than the old end date, then choose Save & restore. The collection is restored automatically on save; no separate publish action is needed. This also applies to manually archived/sold-out collections if their end date is moved forward. If the end date is already valid, use Restore in the list or form. Clearing the date is supported via the explicit Restore collection button. The start date still governs when orders can actually be accepted; an upcoming collection remains nonorderable until its window opens.
- Pieces archived by this collection after installing the patch are restored together, respecting current stock. Pieces with zero stock return as sold out; previously sold-out pieces retain their status. Drafts and independently archived pieces remain unchanged. All archive/restore writes are transactional and recheck the state to avoid a stale expiry job undoing an extension.
- Legacy archived pieces: old data does not distinguish a collection-driven archive from an individual archive. By default these pieces stay archived when the collection is restored. Review the Pieces list, then select the optional legacy recovery checkbox on the archived collection form to restore all unknown-history archived pieces in that collection, or restore them individually after reopening the parent. The checkbox may include pieces manually archived before this patch; use it only after review. Newly independently archived pieces are excluded even when opted in.
- A standalone piece can be restored using its own Restore action (or selecting Active in Edit). A piece in an archived, draft or expired collection must first have its parent reopened or be moved to an available collection. Zero stock never becomes orderable. There is no standalone automatic archive date in the existing data model; the rescheduling feature uses the existing collection Available until field, not the piece Release date.
- Restoring does not create stock, orders or change purchase history. Published pieces cannot be returned to draft to bypass draft-only deletion.

## Validation
12 client and 9 server dependency-light regression suites passed, including in-memory service transactions for expiry, restore, date extension, legacy opt-in, stock, parent guards and a stale job. Nine changed TS/TSX modules passed syntax checks. These are not live Firebase or full production-build tests. Install dependencies in your environment and run npm run build in both directories; use node tests/catalog-actions.test.cjs in client and node tests/catalog-restoration.test.cjs in server after installing TypeScript. Verify on staging with actual staff credentials and Firebase, particularly the scheduled job. For atomic safety, a single collection archive/restore that would modify more than 499 pieces is rejected with a maintenance message instead of partially applying changes.

## Files (relative to project root)
- client/src/api/collections.ts
- client/src/pages/admin/AdminCollectionsPage.tsx
- client/src/pages/admin/AdminProductsPage.tsx
- client/src/pages/admin/AdminCollectionFormPage.tsx
- client/src/pages/admin/AdminProductFormPage.tsx
- client/src/styles/admin-actions.css
- client/tests/catalog-actions.test.cjs
- server/src/modules/collections/collections.service.ts
- server/src/modules/collections/collections.routes.ts
- server/src/modules/products/products.service.ts
- server/src/types/models.ts
- server/tests/catalog-restoration.test.cjs
