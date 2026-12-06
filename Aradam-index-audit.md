# Aradam — Firestore index and dashboard audit

## Scope and result
Reviewed source in both supplied archives: React/TanStack Query frontend, Express/Firebase Admin backend, query call sites, index manifest, generated deployment artifacts, data writes and API envelopes. This is a static source audit plus local mocked/pure tests; no production requests were made. A missing index in source is confirmed; its actual deployed state is not.

## Primary defect
`GET /api/v1/admin/stats` originally used a combined paid count and sum(totalNgn) in an all-or-nothing `Promise.all`. The manifest had only an unrelated four-field orders index (`status`, `createdAt`, `paymentStatus`, `totalNgn`). Add `orders(paymentStatus ASC, totalNgn ASC)`. The old index remains in the manifest to avoid accidental production deletion. Separate count and sum; if revenue fails, paid count and other metrics still work. Each of 13 metric calls has a 6-second response budget (not a cancellation of the underlying RPC). Failed/invalid metrics return null, never zero; valid zero is preserved. Server logs identify the individual failed metric and recognized Firebase error. Frontend preserves the page, marks unavailable metrics, provides a retry button, and shows only authorized analytics. The endpoint may return HTTP 200 with partial/all-null metrics, so monitor metric logs as well as HTTP status.

## Composite index inventory
All entries below are collection-scope. ASC is the default here, ↓ means DESC. Existing definitions must also be deployed and enabled in the target database.

| Collection | Index fields | Query | Original manifest |
|---|---|---|---|
| orders | userId, createdAt↓ | My orders | Present |
| orders | status, createdAt↓ | Staff orders / stale-order job | Present |
| orders | paymentStatus, totalNgn | Paid revenue | Missing; added |
| consultations | userId, createdAt↓ | My consultations | Present |
| consultations | status, createdAt↓ | Staff consultations | Present |
| consultations | userId, status | Count open consultations | Added for corrected count |
| posts | status, publishedAt↓ | Community feed | Present |
| posts | status, type, publishedAt↓ | Filtered community feed | Present |
| supportConversations | userId, lastMessageAt↓ | Customer support list | Present |
| supportConversations | status, lastMessageAt↓ | Staff support list | Present |
| authenticityCodes | status, createdAt↓ | Piece map registry | Present in root manifest; missing from old Vercel copy |
| users | role, createdAt↓ | Correct role-filtered pagination | Added |
| inbox | read, createdAt↓ | Correct newest unread ordering | Added |

There are 13 required definitions plus the retained historical four-field orders definition (14 total). Single-field queries (including status counts, products/collections slug and status queries, array-contains payment reference, team parent, museum published, inbox unread, ordered audit logs, comments, closet and support messages) rely on standard automatic indexes. Root manifest contains no field exemptions; live exemptions were not inspected. Order map queries use equality on paymentStatus and ascending document ID. Verify their exact execution using the read-only probe.

## Other fixes
- `users.service.ts`: filter, sort and paginate in Firestore instead of fetching a limited unordered subset; set createdAt and default fields when a role update creates a missing profile. Existing historical records are not migrated automatically.
- `inbox.service.ts`: unread records are ordered before limit. Existing mark-all-read still processes up to 400 per call; large inboxes may require a separate batching change.
- `consultations.service.ts`: use count of all open consultations rather than inspecting only first 50 historical records. This does not solve simultaneous-request races in the business limit.
- `firestore.ts`: use authoritative snapshot ID rather than any stored ID; reject deleted pagination cursors instead of silently repeating page one.
- `api.ts`, `query.ts`: reject missing success envelopes and malformed paginated lists; ignore empty next cursors; invalidate Overview when relevant mutations run.
- `queryClient.ts`: do not automatically repeat known index-build/missing-index and malformed response failures.
- `format.ts`: invalid dates render safely instead of raising RangeError in common formatting functions.
- `firebaseErrors.ts`: recognize numeric-string gRPC status and additional index-error wording.
- Existing `.vercel/output/static/firestore.indexes.json` had only eight definitions and omitted the newer authenticity and revenue-related indexes. Rebuild rather than deploying stale `.vercel` or `dist` artifacts. Vercel deployment does not deploy Firebase indexes.

## Remaining live data risks / boundaries
Firestore ordered queries exclude documents lacking the ordered field. Existing records with missing `createdAt`, `publishedAt`, `lastMessageAt`, `addedAt`, status/role, userId or paymentStatus can be invisible even if the correct index is enabled. `sum` ignores nonnumeric totalNgn, which can understate revenue. New writes reviewed generally populate indexed fields; no database rows were inspected. Do not invent historical values or blindly backfill dates, prices, or statuses. Reconcile against trusted source records first. Use `--sample-fields` for a bounded root-collection sample; inspect nested inbox, closet, messages and comments separately for actual data completeness. Products and collections use in-memory sorting/filtering; full catalog scaling and comprehensive runtime schema validation are outside this patch. Other APIs still need real integration tests. Revenue retains the existing definition (paid order total, not net revenue or refund-adjusted accounting).

## Deploy and verify
1. Merge patch files into existing checkout, or use cleaned source archive and restore environment configuration from secure storage. Keep production deployment variables out of source archives.
2. Use Node 24 LTS (the supplied dependency lock has packages requiring >=24.12.0), then `npm ci` in both client and server.
3. In server, check that the Firebase CLI project and backend FIREBASE_PROJECT_ID match the intended project. Deploy indexes explicitly: `npx firebase-tools deploy --only firestore:indexes --project YOUR_FIREBASE_PROJECT_ID`. Do not approve removal of unrelated deployed indexes without reviewing them. Wait for Enabled/Ready in Firestore console.
4. In server, `npm run test:indexes`, `npm run test:admin-stats`, `npm run typecheck`, `npm run build`. Run `npm run indexes:check` against the intended authorized project and optionally `npm run indexes:check -- --sample-fields`. These are read-only but may incur Firestore read charges; the revenue/count probes scan matching index entries. The probe logs errors/index creation links server-side; do not share logs containing sensitive infrastructure details.
5. In client, `npm run test:admin-dashboard`, `npm run build`. Redeploy backend and frontend from clean builds. Do not reuse supplied stale generated output.
6. Sign in with owner/admin/manager (analytics:read). Check `GET /api/v1/admin/stats` in Network: 200 with data object and numeric metrics when healthy. Check server logs `[admin.stats]` if any metric is null. A permission failure is distinct from an index failure; editor/support roles intentionally see a welcome screen without analytics.
7. Verify real paid revenue, orders, filtered user paging, inbox order, consultations, community, support, and piece map with known records. Validate empty collections show 0 rather than Unavailable. Test a forced single-query failure only in a staging/mocked environment, not by deleting a production index.

## Local validation
13 test files passed (6 backend and 7 frontend), including newly added admin stats/dashboard regression tests and existing payment, map, piece registry, motion, flow and toast suites. Tests use mocks/static contracts or pure logic, not a deployed app. All 249 source TS/TSX files were syntax-transpiled without reported TypeScript syntax diagnostics. Full dependency-aware typecheck, production build and live Firestore index verification were not performed: offline npm install failed because dependencies were not cached, and no production credentials were used. The new read-only index probe was syntax-transpiled but not run against Firebase.

## Credential hygiene
The original archives contained .env and .vercel environment files. These are excluded from the cleaned archive and patch. If private keys or production secrets were shared outside the intended trusted environment, rotate/revoke them and update deployment secrets. No credential values are included in this report.
