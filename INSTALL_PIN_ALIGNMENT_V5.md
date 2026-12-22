# Aradam — Geographic pin alignment (V5)

Apply to the existing project after V3, whether or not V4 was applied. This patch keeps the red version of the original enamel pin with a silver stem; it does not restore the rejected V4 needle design.

## Installation
1. Extract the ZIP at the Aradam project root (the folder containing `client/` and `server/`). Merge the directories; do not delete the existing client folder.
2. Replace `client/src/components/map/YarnGlobe.tsx`, `client/src/components/map/PurchasePin.tsx` and `client/tests/refinements.test.cjs`.
3. Add `client/src/styles/pin-alignment.css`. `YarnGlobe.tsx` imports it directly. Leave `refinements.css`, `luxury.css`, `purchasePins.ts`, the texture and the server unchanged. If you have customized the replaced files, review/merge those changes first.
4. From `client/`, run `npm ci` if dependencies are missing, then `npm run dev`. Hard-refresh the browser. Run `npm run build` before deploying.
5. Run `node tests/refinements.test.cjs` and `node tests/yarn-globe.test.cjs` from `client/`.

## What changed
- The projected latitude/longitude is mapped into exactly the same square and radius ratio as the canvas.
- The SVG needle-tip coordinate is (33, 44), rather than the center or percentage-based offset of a differently sized marker button. Every pin shaft in a cluster converges to that point, with heads spread for legibility. Counts above three retain the existing label.
- The transform scales about the anchor origin. Rotation commits the canvas and marker positions together. The scoped stylesheet resets inherited marker dimensions, padding, transform origins and competing transforms. Hidden-hemisphere pins are not drawn.
- The public World continues to show country-level anchor coordinates, not customer delivery addresses. Only the authorized staff view shows exact stored coordinates. This is a rendering-alignment fix, not a change to geocoding precision or geographic data.

## Verification
- All ten dependency-light client regression suites passed on the V4 baseline plus this patch.
- Chromium fixture tests used the actual transpiled marker component markup and the V3 and V4 CSS cascades, across three viewport sizes, four globe orientations and three zoom levels. 72 layout cases, 648 needle-tip measurements, maximum difference from the projected point 0.0348 CSS pixels (subpixel rounding). These fixtures do not exercise a running React application or backend.
- Full application production build and live integration testing are not verified here.

## Acceptance on staging
1. Select a destination: its needle tip should move to the center of the Earth when rotation settles.
2. Rotate or drag the globe, zoom repeatedly, and resize from mobile to desktop. Tips must stay attached to their geographical coordinates and disappear when rotated behind the globe.
3. Verify one, two, three and more than three purchases at one location. All visible tips must meet the same point; only the heads separate. The overflow label shows the total.
4. Compare a verified staff marker with its saved latitude/longitude; for public markers compare with the configured country anchor rather than an individual street address.
