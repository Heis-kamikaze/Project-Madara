# Aradam server — order map change set

Merge these files into the root of the supplied server repository, preserving paths. The change set is based on the top-level `src/` in the supplied ZIP, not its stale `dist/` or `.vercel/output/` copies. No new npm dependencies, Firestore security rules or index definitions are required for the proposed queries (the usual automatic single-field indexes must be enabled). If Firestore requests an index, create the index indicated in staging before deployment. `package.json` changes only to add the `geocode:orders` script; merge that script rather than replacing a newer manifest.

## Behavior and routes

The map represents **shipping destinations**, not IP addresses or the physical place a customer clicked Buy. The same policy applies to both views: count one order (not items), with `paymentStatus === 'paid'` and status paid, processing, shipped, delivered or needs_attention. Paid orders needing attention are included because money was received, though the order may not be fulfillable yet. Unpaid, cancelled and refunded orders are excluded. To change the business policy, edit `eligible()` in `src/modules/map/order-map-data.ts`.

- `GET /api/v1/map/orders/regions` (alias `/api/v1/map/orders/countries`): public `{data:[{country:"NG",count:2}],meta:{total:2,unknownCountryCount:0}}`. Countries are normalized from checkout names or codes. Unknown country orders count toward total but have no pin. Reads only status/payment/country projections and never the private collection. Aggregates are cached per process for 60 seconds; no customer IDs, addresses or coordinates in the response. All countries, even counts of one, are displayed. Review whether sparse-count suppression is required before public deployment. The old `/map/regions` authenticity endpoint is unchanged.
- `GET /api/v1/map/orders/points?limit=250&cursor=...`: Firebase authentication and current `orders:read` role permission, with token revocation/disabled account checks. Returns `{data:[{id:"order-id",orderNumber:"ORD-123",country:"NG",latitude:6.5,longitude:3.3}],meta:{nextCursor:null,scannedEligibleCount:1,missingCoordinatesCount:0}}`. IDs are Firestore order IDs and order numbers are for staff only. Meta counts describe the current page only. The cursor is the last scanned paid order ID, so a page can legitimately have zero points and a non-null next cursor. The client handles this. No coordinates are returned for low-quality/unmatched/changed addresses. Access is audited using the existing best-effort audit helper. Private responses use `Cache-Control: private, no-store` and `Vary: Authorization`.
- `PUT /api/v1/map/orders/points/:id`: requires current `orders:write` and valid Firebase auth. JSON `{ "latitude": 6.5, "longitude": 3.3 }` (illustrative only); use coordinates independently verified against the order's shipping address. Stores a private verified point and returns `{data:{saved:true}}`. This is an administrative API, not a customer or staff map UI form. The existing role matrix permits owner/admin/manager writes and owner/admin/manager/support reads; editor/customer cannot read points. Current claims are rechecked on each request, so a stale staff token cannot retain access after a role change. Previously displayed data can remain visible until a browser refresh/refetch; already disclosed data cannot be recalled.

## Coordinate storage and geocoding

Firestore collection `orderMapLocations/{orderId}` is created on first write. Records contain `addressHash`, `precision` (`rooftop`, `verified`, or `unmatched`), `source`, `updatedAt` and valid latitude/longitude for matched locations. No actual address is copied into this collection. A transaction checks that the shipping address and payment status still match before saving. The fingerprint also prevents displaying stale coordinates if an address changes. Ordinary Order documents and customer-facing order endpoints are unchanged; existing Firestore rules deny direct client reads of all collections. Do not weaken these rules.

Public counts work without a geocoding provider. For exact staff pins, choose one of these paths:

1. Save independently verified coordinates via the staff-only PUT endpoint. Do not use city/country centroid guesses.
2. Run the optional Mapbox Geocoding v6 CLI. It uses server-side permanent geocoding and accepts only exact street/address-number matches at rooftop accuracy in the same country. The result is a high-quality **address-level estimate**, not proof of a user's physical location or GPS reading. This conservative filter may leave many addresses unmatched, particularly in areas with incomplete coverage. Do not relax it to city/street centroids; use independently verified coordinates where needed.

Mapbox permanent storage requires an eligible billing account/contract: https://docs.mapbox.com/api/search/geocoding/#storing-geocoding-results . Review provider terms, billing, customer privacy notice, lawful basis, and retention policy before enabling. No names, phone numbers, emails or order/customer IDs are sent; address fields are sent to the provider, so this is a third-party personal-data disclosure. Unit/secondary address line is not sent, because the map locates the building rather than a unit. The CLI stores no provider response or full address, and avoids printing URLs/tokens. The token stays server-side; **never** prefix it with `VITE_` or place it in a browser build.

In a trusted server shell using a staging Firebase project:

```sh
npm ci
npm run typecheck
npm run build
node tests/order-map.test.cjs
node tests/order-map-routes.test.cjs
npm run geocode:orders -- --limit=100
```

The last command is a dry run: reads candidate orders, does not call Mapbox or write coordinates. To enable geocoding set `MAPBOX_GEOCODING_TOKEN` and `ORDER_MAP_GEOCODING_APPROVED=true` in the server's environment or secret manager, then run:

```sh
npm run geocode:orders -- --apply --limit=100
```

Repeat for additional batches. Existing matched/verified points and unchanged unmatched addresses are skipped. For an explicit retry of unmatched addresses, append `--retry-unmatched` (may incur additional charges). Unmatched addresses remain unplotted. Provider/network errors stop the run without recording the failed lookup; fix and rerun. Do not run multiple backfills concurrently; duplicate provider charges are possible. The command is intentionally NOT wired into payment/checkout or the existing 10-second Vercel request handler. For future orders, run the approved command as a scheduled external worker/cron with a compatible Node environment and trusted credentials. Until then, newly paid orders appear in public country counts but exact staff pins appear only after verification/geocoding. Configure a retention/deletion job according to your policy; no automatic deletion is added, and cancelled/refunded orders are no longer returned but their private location records remain until removed. When deleting an order for privacy, delete its location document too.

## Deployment and verification

Use Node 24.12+ (check the locked Firebase engine requirements) with your existing server environment. Run `npm ci`, typecheck, build and deploy the newly built output through the existing pipeline. Do not deploy stale `dist/`/`.vercel` files from the upload. Apply the client change ZIP to the animated/dark-mode client, not to the original unmodified client. Ensure `VITE_API_URL` targets this server API prefix.

Smoke tests in staging (BASE is your `/api/v1` base; use staging tokens, never paste tokens into a chat):

```sh
curl -i "$BASE/map/orders/regions"
curl -i "$BASE/map/orders/points" # 401
curl -i -H "Authorization: Bearer $CUSTOMER_TOKEN" "$BASE/map/orders/points" # 403
curl -i -H "Authorization: Bearer $STAFF_TOKEN" "$BASE/map/orders/points?limit=1" # 200; private,no-store
curl -i -H "Authorization: Bearer $STAFF_TOKEN" "$BASE/map/orders/points?limit=0" # 400
```

Test editor/support/manager accounts, demote staff with an old token, verify 403, revoke token and verify 401, verify PUT access with support/manager, and confirm normal customer order responses lack coordinates. Compare country totals to the actual order database. Test page cursors even when first page contains no valid coordinates. Test empty map, address changes, cancelled/refunded orders, and repeated geocoding. Staff points are paginated rather than pretending to display every order at once. For larger stores, replace the public scan with a transactionally maintained aggregate or periodic precomputed summary to limit read cost and serverless latency. The current server scans paid rows in pages of 500, and the staff endpoint scans at most 250 paid rows per request.

## Validation in this environment

All 70 server TypeScript source files parsed without errors. Strict TypeScript compilation of the pure policy/coordinate module passed; automated country normalization, paid order inclusion, geocoder filtering and stale-coordinate tests passed. Isolated route/service tests passed with fake Firebase/Firestore and Express registration, exercising actual auth and permission middleware, public projection, 401/403, revoked/demoted claims, page cursors, audit calls and private writes. The harness stubs Zod route validation, which must be exercised in staging. No real Firebase credentials, orders or Mapbox requests were used. Full server build, real auth/security tests, Firestore index validation and provider coverage were not verified because npm dependencies were unavailable (registry DNS failure) and the environment uses Node 22. No deployment performed.
