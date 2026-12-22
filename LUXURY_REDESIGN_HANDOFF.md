# ARADAM — World & luxury experience refresh

## What changed

| Client concern | Source changes | Acceptance check |
| --- | --- | --- |
| World should be immersive and a yarn Earth | Full-width viewport-height World, textured orthographic sphere, real 3D rotation, depth-aware pins, zoom, reset, destination selection and explicit staff/public switch. No remote map tiles. | Open `/world` on desktop and phone. Rotate; pins on the far hemisphere disappear; selecting a destination rotates the correct point to the front. |
| Not a luxury aesthetic | Warm ivory / ink / brass house palette, editorial headlines, more breathing room, quieter controls, clearer product cards and direct runway-to-collection CTAs. Retains brand assets, CMS media, dark mode and existing product data. | Compare the home, collections, pieces, account and checkout on mobile and desktop against brand-approved photography and typography. |
| Confusing suite | Removed mandatory daily circular entry gate. Mobile menu now uses labelled navigation in a native modal; direct collection and World links on home. Product names visible; more legible fields and touch targets. Staff registry moved out of the public World experience to its existing admin route. | Enter home without an extra tap; navigate to all main sections, account, checkout and client services; verify keyboard focus and escape behavior. |
| Location fetching and updating | Review-before-apply delivery address suggestions, cancel/manual fallback, response validation, preservation of unit for same street, partial profile address validation, map polling and retry, shorter country cache, staff verified point editor, bounded geocoding job and recurring retry of old unmatched records. | Test browser permission grant/deny, API timeout, address replacement, account save/reload, order payment/refund, map refresh and staff coordinates. |

## Intentional privacy and product decisions

- Purchase = eligible paid order (the existing backend policy), not the number of individual items or live customer GPS. Public pins use approximate country anchors; exact addresses and coordinates remain staff-only. A country can contain several orders. The World does not fabricate sample purchase pins when data is empty.
- `/world` is the public view for everyone. Staff with `orders:read` can open `/world?view=staff`; the private endpoint independently rechecks permission and token revocation. Staff with `orders:write` can verify coordinates in Admin > Orders. The existing piece registry remains available in Admin > Piece map. Only independently verified shipping coordinates should be entered.
- The visual is a procedural yarn-textured sphere with shaded depth and real geographic projection, not a commissioned photorealistic yarn asset. The texture is checked in at `client/public/yarn-earth.jpg`, generated from existing Natural Earth geometry; the optional generator is `client/scripts/generate-yarn-texture.py` (Python, NumPy, Pillow). Existing geography attribution is retained in client documentation. The browser needs no additional 3D dependency.
- The luxury visual choices and removal of the circular intro are proposed design decisions; confirm with the client before production release. Desktop World fills the screen below navigation; narrow screens can scroll to keep controls accessible. No other business logic intentionally changed.

## Installation & deployment

Use the Node version required by the existing dependency lockfiles (some Firebase packages require Node >=24.12.0). Install independently in `client` and `server` with `npm ci`. Run `npm run build` in both, then start with the project's documented environment configuration. No credentials are supplied in this package. Do not put provider tokens in the client bundle.

1. Set the existing client `VITE_API_URL` and Firebase web configuration. Configure HTTPS and the correct backend CORS origins. Browser geolocation requires a secure context and user permission (or localhost for development).
2. On the backend set `MAPBOX_GEOCODING_TOKEN` and `ORDER_MAP_GEOCODING_APPROVED=true` **only after** permanent geocoding/storage is approved under the account's provider agreement. The current code uses permanent Mapbox geocoding. Without configuration, public country counts can still work, but device reverse lookup and automated precise geocoding will not. Manual address entry remains available.
3. For a persistent server, use the existing internal scheduler (`ENABLE_INTERNAL_SCHEDULER=true`, `JOB_INTERVAL_MINUTES` appropriate to load). For serverless deployment, configure an external scheduled POST to `/api/v1/jobs/run`, `x-cron-secret: <CRON_SECRET>`, JSON body `{"job":"geocode-paid-orders"}`. Never expose the secret to the browser. Confirm host plan supports the 60-second Vercel function limit now requested in `server/vercel.json`. Geocoding has a 35-second soft scheduling budget, ten-attempt cap and lease; individual requests and DB operations can extend total elapsed time. Use existing `npm run geocode:orders` for controlled backfill if appropriate. Monitor job counts (`attempted`, `saved`, `unmatched`, `failed`). Old unmatched addresses retry after seven days; temporary failures retry on the next rolling sweep.
4. Deploy/check existing Firestore indexes and rules using the repository instructions. Public queries use a ten-second in-process cache; client refreshes on mount/focus and every 30 seconds while active. Private queries refresh similarly. Cross-instance propagation is eventually consistent, and precise locations are asynchronous. Confirm that paid orders appear and cancelled/refunded orders disappear on staging.
5. Use staging with non-sensitive test records and real configured services. Validate a paid order with a recognizable country, one with unknown country, one with an unmatched geocoder result, a manually verified location, a refunded order, and a demoted staff session. Verify shipping-address corrections don't change historical paid orders merely by editing a profile address.

## Verification performed in the provided environment

- All 9 client dependency-light test scripts and all 7 server dependency-light test scripts passed, including new yarn globe projection tests and existing mocked map authorization tests. Three existing source-contract checks were adjusted for intentional changes: World registry link instead of embedding, explicit private route, no landing intro SwanMark. These are not browser E2E tests.
- Full npm dependency installation could not complete: registry DNS lookup failed (`EAI_AGAIN`). Consequently a full TypeScript project typecheck, Vite production bundle, server production build, browser rendering, responsive visual QA, and live Mapbox/Firebase/Paystack tests are **not verified**. Do not treat this as an approved production release until those checks succeed.

## Tests

Run from `client` and `server` independently after dependencies are installed:

```sh
for f in tests/*.cjs; do node "$f" || exit 1; done
npm run build
```

## Suggested staging sign-off

- Desktop at 1440×900 and phone at 390×844; Safari and Chrome; touch rotation, keyboard rotation buttons, zoom, reset and country picker.
- No overlap hiding the Globe controls or mobile menu. Test slow network, missing texture, zero locations, retry and screen readers.
- Address suggestions never replace unsaved manual edits or persist until the user confirms and submits; test same-street unit and different-street unit behavior.
- Staff permissions, revocation, failed fetch clearing private pins, manual coordinate update, refresh and scheduled backfill.
- Confirm typography, color direction and media with the brand owner; approve actual screenshots before release.
