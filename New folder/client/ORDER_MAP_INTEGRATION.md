# Aradam client — order map changes only

## Apply

Merge these files into the root of the previous **animated + dark-mode** client, preserving relative paths. This is a map-only change set, not a full client. It includes all required map additions and changed existing source files relative to `Aradam_Client_Animated_Dark_Mode.zip`. If you already applied the earlier full map ZIP, replace the corresponding files with these corrected versions. The unused `src/components/map/mapData.ts`, `src/components/map/worldGeometry.ts` and `docs/server-order-map-reference.ts` from that earlier ZIP are not needed and can be deleted if you have them (no active imports). No dependencies or `.env` changes are required.

Deploy the companion server map change set first. The client uses your existing `VITE_API_URL` and Firebase authentication. It expects `/map/orders/regions` (public) and `/map/orders/points` (private, paginated). Public totals refresh on a 60-second interval; paid orders are aggregated by shipping destination country. Staff with `orders:read` see stored address-level coordinates, not purchaser GPS. Other staff and non-staff see country-level markers. Staff query cache is scoped to the account and removed on identity changes, sign-out or when refreshed permissions disallow it; private requests use no-store. Fetch errors hide private pins and show public country data instead. The server is the security boundary. Staff can load additional pages, including pages after empty results, and the loaded/missing counts are page-based. Precise markers appear only when the server has verified or rooftop-matched coordinates. The client uses the bundled Natural Earth world geometry and requires no tile provider or map key. Existing dark mode and GSAP animations are preserved; the map itself stays stationary during interactions.

## Files

- `src/pages/WorldPage.tsx` — role-aware map, paging, counts, error handling.
- `src/components/map/OrderWorldMap.tsx` — interactive SVG with zoom/pan and keyboard-accessible pins/location list.
- `src/data/map/worldGeography.ts` — local country boundaries and representative anchors.
- `src/lib/orderMap.ts` — active projection, country grouping and exact coordinate validation.
- `src/api/orderMap.ts` — two separate queries with consistent cache keys.
- `src/api/orders.ts`, `src/pages/CheckoutCompletePage.tsx` — map cache invalidation on order and payment changes.
- `src/auth/AuthProvider.tsx` — account-scoped map cache removal.
- `src/lib/api.ts` — no-store request option.
- `tests/order-map.test.cjs` — tests the actual active map utility, not the old unused geometry.
- `docs/COUNTRYINFO_LICENSE.txt` — attribution.

## Validation

Strict compilation of active map data/projection modules and Node tests passed. All client source files parsed without syntax errors. Full React build, ESLint, and browser/runtime tests are not verified: npm registry DNS was unavailable and the locked Firebase packages require a newer Node version than the environment. No deployment performed.

After merging on Node 24.12+:

```sh
npm ci
node tests/order-map.test.cjs
npm run lint
npm run build
npm run dev
```

Visit `/world` as anonymous, customer, editor, support and manager users. Check the network panel: anonymous/customer/editor must not request private points. Support/manager should see verified locations, and private responses should have no-store. Test direct endpoint authorization separately, log out/switch identities, zoom and pan on mobile/desktop, select markers, use Load more, toggle light/dark and reduced motion, and verify that missing coordinates never become fake markers. For paid order changes, country counts may be stale for up to the server's aggregate-cache TTL plus refresh delay. Previously visible staff coordinates cannot be recalled; fresh requests check authorization on the server.

## Geographic attribution

Natural Earth 1:110m low-resolution boundaries, public domain: https://www.naturalearthdata.com/about/terms-of-use/ . Shapes are illustrative, not an authoritative political-boundary reference. CountryInfo representative anchors: https://github.com/porimol/countryinfo (MIT; see included license; some small-territory anchors supplemented manually). Country marker positions are representative, never delivery addresses. This is a country-boundary basemap, not street or satellite imagery.
