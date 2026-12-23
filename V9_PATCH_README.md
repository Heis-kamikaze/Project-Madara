# Aradam V9 — production hardening

## Select one patch

- `aradam-v9.patch`: incremental patch for the V8 source previously delivered.
- `aradam-v9-from-original.patch`: cumulative V8 + V9 patch for the original `New folder.zip` source. Do not apply both.

From the project root (the directory containing `client` and `server`):

```sh
git apply --check /path/to/aradam-v9.patch
git apply /path/to/aradam-v9.patch
```

For the original source, substitute `aradam-v9-from-original.patch` in both commands. Commit local changes before applying. No new npm package dependencies are required.

## Changes

- Checkout: atomic stock reservation, expected-price validation, transaction-safe payment confirmation, reservation cancellation/reconciliation, duplicate-order protection and per-customer limit of three unpaid orders. Default reservation window is 30 minutes (`RESERVATION_MINUTES`). A checkout with a potentially payable provider reference remains reserved until its outcome is known. This deliberately favors avoiding overselling over immediately releasing stock. Stuck provider sessions need operator review.
- Refunds: Paystack-backed full refunds, deterministic reference, retry/reconciliation, provider-confirmed processed status, explicit opt-in restocking. Restocked sold-out pieces become archived for review. If a legacy product is missing, the financial refund is recorded and an inventory reconciliation issue is shown. Partial refunds, chargebacks, and automatic recovery of terminal provider refund failures are not included.
- Catalog: recoverable soft deletion for owner/admin (including unused drafts); trash and restore for products/collections; published items restore archived, drafts restore as drafts. Order/authenticity/reservation dependencies and live collection members block deletion. Restore the collection before its deleted products. Featured collection reference is cleared on delete. No permanent purge or automatic redirect/legacy slug backfill. Transactional slug locks protect new allocations.
- Database: order reference arrays, backfill script, indexed checks after migration, paginated admin lists and trash, eight added composite indexes. Complex public catalog search/sorting still uses the legacy approach.
- Security: fresh Firebase claims and disabled/revoked-user checks on authenticated requests; permission-scoped catalog caching; current-role refresh on focus; private response caching restrictions; transaction-bound audit entries for critical mutations where possible. Role changes span Firebase Auth and Firestore and cannot be fully atomic across those services.
- Jobs: durable inbox/email outbox with retries, bounded processing and leases, payment/refund reconciliation and stale-order processing. SMTP delivery is at-least-once, not exactly-once. Dead outbox entries need operator review.
- Frontend: checkout price validation, admin refund and trash UI, responsive admin pagination, adaptive globe rendering with precomputed geometry, mobile vertical scrolling and focus-aware inbox polling. Globe vertical rotation can use controls; visual/browser accessibility testing remains outstanding.
- Media: direct deletion is disabled as a conservative safety measure. `review:media` produces review candidates from Cloudinary and Firestore; it never deletes media. Results are not definitive proof of non-use (external references may exist); run off-peak and review manually.

## Deployment checklist (staging first)

1. Export/backup Firestore, verify restoration procedure, save existing deployment revisions and environment configuration. Use a maintenance window. Reconcile and drain existing V8 in-flight Paystack authorizations/pending orders before switching writers; legacy authorizations were created without reservations. Do not allow mixed V8/V9 checkout writers.
2. Install locked dependencies and verify full production typechecks/builds in your own environment:

```sh
(cd server && npm ci && npm run typecheck && npm run build)
(cd client && npm ci && npm run build)
```

3. Deploy the updated Firestore indexes in the intended Firebase project and wait until ready:

```sh
cd server
npm run indexes:deploy
```

Verify the configured Firebase project before running any deployment or migration command. The index manifest now has 21 entries.
4. Deploy V9 backend and frontend together. Verify existing credentials/config for Firebase, Paystack, SMTP, Cloudinary, and the server's `CRON_SECRET` (at least 16 characters). Optional `RESERVATION_MINUTES` defaults to 30. Verify that the existing Paystack webhook endpoint remains configured and reachable.
5. After ALL old writers are stopped, run the idempotent order reference backfill using credentials for the intended environment:

```sh
cd server
npm run backfill:order-references
```

The script sets `migrationState/orderCatalogReferencesV9.complete` only when successful. Before completion, the legacy full scan remains active. If invalid historical records are reported, repair them and rerun; do not manually mark the migration complete. Do not resume V8 writers after setting the marker.
6. Configure your external scheduler to POST `/api/v1/internal/jobs/run` with `Content-Type: application/json`, header `x-cron-secret: <CRON_SECRET>`, and JSON such as `{"job":"deliver-outbox"}`. Schedule jobs separately, not `all`, to limit serverless runtime. Suggested initial frequencies (adjust to workload/provider quotas):

| Job | Frequency |
|---|---|
| deliver-outbox | 1 minute |
| reconcile-payments | 2 minutes |
| cancel-stale-orders | 5 minutes |
| reconcile-refunds | 5 minutes |
| archive-collections | 15 minutes |
| geocode-paid-orders | 15 minutes |

Check response bodies for per-job errors even on HTTP 200. Alert on dead email outbox entries, aged payment reservations, refund failures, and job errors. No external scheduler or alerting infrastructure is provisioned by this patch.
7. Run end-to-end tests with Firebase emulator/staging and Paystack test mode before enabling production traffic. Verify concurrent checkout for one unit, duplicate and late webhook, failed/abandoned checkout, price change, refund processed/pending/failure, restock/no-restock, role revocation, trash/restore, email retry, index queries and mobile layouts.
8. Optional non-destructive media review: `(cd server && npm run review:media)`. It reads Firestore and Cloudinary inventory; review costs and external references before proceeding. It is not a purge command.

## Validation completed in the patch environment

- All 21 repository test scripts passed (12 client, 9 server), with additional mocked concurrency/reservation/refund and catalog restoration cases.
- Changed TypeScript/TSX syntax transpilation was checked using the available global TypeScript compiler; this is not a full dependency-aware typecheck.
- Git whitespace check and clean-base patch application checks performed for both variants.
- Full npm dependency-aware builds, real Firestore transactions/index readiness, Paystack/SMTP/Cloudinary connectivity, device testing and live deployment have not been verified in this environment.

Re-run the existing test scripts from their package directories after installing dependencies:

```sh
(cd client && for test in tests/*.test.cjs; do node "$test" || exit 1; done)
(cd server && for test in tests/*.test.cjs; do node "$test" || exit 1; done)
```

## Rollback and remaining work

Do not simply downgrade to V8 after V9 handles production traffic. V8 ignores reservations, new deleted states, refund/outbox state and indexed reference requirements. Stop checkout/writers, reconcile provider transactions/refunds and reservations, preserve pending outbox events, and plan a forward repair or controlled data migration with verified backups before rolling back. Reverting Git alone does not undo external payments or data mutations.

Remaining: public catalog query/search redesign, complete legacy slug/redirect migration, end-to-end/emulator and visual regression automation, live performance/accessibility measurements, monitoring and alerting infrastructure, backup scheduling/recovery drill, operator tools for stuck payments/refunds/outbox entries and reference-aware media purge. V9 implements core hardening, not every item in the broader V9–V11 roadmap.
