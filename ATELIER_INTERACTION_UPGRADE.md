# Aradam — Atelier interaction & location edition

## Design direction
The existing ivory, bronze, ink, espresso, burgundy and map palettes, swan marks, circular navigation, routes and page hierarchy are retained. Editorial Bodoni Moda headings and Hanken Grotesk utility typography remain. This iteration separates the architectural garment-gallery geometry from softer, tactile interactive surfaces. Apple-inspired principles are clarity, predictable controls, visible state, restrained depth, touch targets and reduced-motion behavior; atelier principles are photographic emphasis, restrained typography, material-like surfaces and generous negative space. No external design assets were copied.

### New reusable components
- `AtelierSelect`: custom select-only combobox, checkmarked selection, keyboard navigation (arrows, Home/End, Escape, Enter/Space, first-letter search), disabled options, outside dismissal and a visually hidden form-validation proxy. Active dropdowns use it instead of device select menus.
- `AtelierDate`: custom month calendar for date and local date-time filters/administration, explicit Apply/Clear and local hour/minute controls. Booking calendar stays intact with matching navigation symbols.
- `AtelierFileInput`: custom upload surface with visible focus and file-type restrictions. The OS file chooser is intentionally retained for access to local files.
- `atelierConfirm`: styled modal replacing active `window.confirm` calls; Escape cancels and focus returns to the invoker.
- Custom-styled checkboxes, radio inputs, number inputs and input surfaces retain native input semantics and mobile keyboards. Browser permission prompts remain native for security.
- Icon semantics across member navigation, inbox categories, admin navigation, destructive actions, calendar and map controls; existing links and permissions retained.
- Styles in `client/src/styles/atelier-controls.css`, using existing color tokens in both themes. No added runtime package dependencies.

## Map interaction
`OrderWorldMap` now tracks up to two pointers. A touch swipe at the full-world view enters 1.5x zoom so the map can move; subsequent swipes pan. Pinch is anchored around the gesture midpoint. Mouse drag remains available at zoomed levels. Bounds, zoom controls, reset, accessible marker activation and the existing country-summary/staff-precision distinction remain. The map deliberately consumes touch gestures inside its surface; the rest of the page scrolls normally. Test actual iOS Safari and Android Chrome, including pointer cancellation, tap selection, pinch and page scroll outside the map.

## Address workflow
Account delivery address and checkout share `AddressForm`. On explicit **Use current location**, the browser requests permission and retrieves GPS coordinates. Existing address data is replaced only after confirmation; the previous apartment/unit is cleared because it may no longer apply. Name and phone remain unchanged. The client sends a POST to authenticated `/api/v1/users/me/location-address`; the server rate-limits, validates latitude/longitude and calls Mapbox v6 reverse geocoding. The response contains an editable street address suggestion, not GPS coordinates. GPS is not persisted by the application and should never be treated as a verified shipping pin. Denied permission, unsupported/insecure context, timeout, unavailable service and unmatched addresses preserve manual entry. Changes during a lookup cancel the pending operation. Users should check street, unit and postal code before submitting.

### Forward geocoding and privacy
The existing paid-order map data flow is extended using the `geocode-paid-orders` job. It reads eligible paid orders, skips unchanged address hashes, and forward-geocodes the stored shipping address. Only existing strict exact address / rooftop / same-country matches are accepted. Unmatched or low-precision results are not plotted. The job is bounded to 10 provider requests and 5 pages of 50 orders per run, persists a rolling cursor and uses a short lease to avoid overlapping runs. It stores accepted coordinates and the address fingerprint only in the pre-existing server-only `orderMapLocations` collection. Manual staff verification is preserved and stale hashes suppress obsolete locations. Public map data remains country aggregates; exact order coordinates remain staff-only. The `internalJobs/orderGeocoding` cursor/lease is private under existing deny-all Firestore rules. No name, phone, email, customer/order ID is sent to the provider; forward lookup sends street, city, region, postal code and country. Reverse lookup sends GPS coordinates. The existing `geocode:orders` script remains available for manual backfill and retry of unmatched records.

## Deployment checklist
1. Restore your existing `client/.env` and server environment variables; this archive contains no live credentials. Install dependencies using `npm ci` in both `client` and `server`.
2. Review privacy disclosures, provider terms and billing for permanent geocoding: https://docs.mapbox.com/api/search/geocoding/. Both lookups request `permanent=true` because address suggestions and verified coordinates can be saved. Permanent requests may incur charges.
3. Add to the server environment (never the frontend):
   ```dotenv
   MAPBOX_GEOCODING_TOKEN=pk.eyJ1IjoiaGVpcy1rYW1pa2F6ZSIsImEiOiJjbXhub21obmkwMXF5MnhwdGIwZ3F5dWFyIn0.SsXoVL-z6TFqGV9m6jrgdg
   ORDER_MAP_GEOCODING_APPROVED=true
   ```
   Without these, manual addresses and checkout still work; reverse lookup returns a friendly unavailable response and the job skips work.
4. Use HTTPS in production for browser geolocation. Ensure any hosting Permissions-Policy permits geolocation for your own origin.
5. Configure the existing internal scheduler (`ENABLE_INTERNAL_SCHEDULER=true`, `JOB_INTERVAL_MINUTES=15`) on a long-lived server, or use external cron for serverless. Trigger `POST /api/v1/internal/jobs/run` with `x-cron-secret` and JSON `{"job":"geocode-paid-orders"}` (check existing route prefix in `server/src/routes.ts`). The existing `all` job also includes this job. Do not use overlapping schedulers. The first run may take up to roughly 80 seconds for 10 provider requests; ensure the host's execution timeout is sufficient or use the manual script.
6. Build both projects (`npm run build`); verify checkout, account save, denied location, provider failure, no GPS leakage, staff-only map, and custom controls using real browsers/devices.

## Validation performed in the editing environment
- Syntax transpilation: 257 TS/TSX source files, no syntax diagnostics.
- All 15 repository test scripts (8 client, 7 server) passed with global TypeScript and temporary Node types. The existing map-landing test stub was updated to recognize the new select component; its business assertions are unchanged.
- Added focused `client/tests/atelier-gestures.test.cjs` and `server/tests/atelier-geocoding.test.cjs` (mocked provider) and corresponding npm scripts.
- Strict TypeScript check of pure backend geocoding/parser and order-map data passed.
- Full app dependency installation, full build, live browser/device tests, live Firebase and Mapbox calls were not verified in this environment. Test coverage does not prove accessibility compliance or visual parity on real devices. No runtime credentials were used.
