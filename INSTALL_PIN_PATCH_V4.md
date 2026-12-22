# Aradam V4 — Apple Maps-style yarn pins

Apply on top of the V3 refinements patch, not the original project. Merge the included `client` folder into your project root, replacing the five files below (or merge manually if they have been edited since V3):

- `client/src/components/map/PurchasePin.tsx`
- `client/src/components/map/YarnGlobe.tsx`
- `client/src/lib/purchasePins.ts`
- `client/src/styles/refinements.css`
- `client/tests/refinements.test.cjs`

No new dependencies, texture changes, backend changes or migrations. The original intro-ring, editorial pages, archive states and all other V3 changes are retained.

## What changed

A solid glossy red spherical bulb sits on a slim polished silver sewing needle. Each tip is anchored on the yarn sphere with a tiny contact shadow; the needle points outward from the sphere with an upward tilt and natural orthographic foreshortening. The pin may appear nearly end-on at certain angles, as a real pin would. The visible drawing uses shaded SVG, while its placement and needle axis use 3D spherical geometry; this is not a WebGL mesh. Markers remain hidden on the rear hemisphere. The marker cluster shows one to three pins and, above three purchases, the total count over the group. Multiple needles are illustrative offsets on the sphere around the actual coordinate, not new purchase locations. The existing marker selection, location data, privacy rules and rotation controls are unchanged.

## Run

From the project root:

```sh
cd client
npm run dev
```

For an existing installed project, run `node tests/refinements.test.cjs` and `npm run build` before deploying. If dependencies are missing, install them using your normal project setup first.

## Acceptance checks

- Inspect World with one, two, three and four or more purchases at a location.
- The pins have round red bulbs (no hole or teardrop) and silver metal stems that meet the yarn at their needle tips.
- Rotate left/right/up/down and zoom; the marker locations must remain on the surface and the needles should change angle rather than float above the yarn. A nearly end-on pin is expected to show little of its shaft.
- Confirm the numeric total appears only when the count exceeds three.
- Check selection by clicking the red bulb or using Tab/Enter; dragging empty yarn still rotates the globe.
- Check the normal-zoom stage on mobile and desktop and verify that the globe controls remain reachable. Zoomed content can be clipped by the stage as before.

## Validation

All 10 existing client regression suites passed with the five replacement files applied to the merged V3 project. The updated refinement test also verifies spherical contact for hundreds of combinations of viewport radius, location, and purchase count, plus centre/rim needle orientation and red bulb count. Production build and full browser integration have not been verified in this environment; verify those in your local/staging setup before release.
