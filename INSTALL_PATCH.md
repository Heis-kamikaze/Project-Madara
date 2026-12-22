# Aradam — Intro ring and yarn Earth patch (v2)

Apply to the previously delivered Aradam_Luxury_Redesign project, not the original upload. This is a small replacement patch, not a complete standalone project.

## Drop-in instructions
1. Back up or commit your current project. Extract this archive to a temporary folder.
2. Open your existing Aradam project root (the folder containing `client/` and `server/`). Copy the extracted `client/` folder into that root, merging folders and overwriting the six files listed below. Do not delete the existing client directory. If you have local edits to these files, merge them instead of overwriting.
3. In a terminal at the project root, run `cd client`, then `npm ci` (only if dependencies are not already installed), then `npm run dev`. The existing backend and environment configuration must remain in place. Run `npm run build` before deploying.
4. No new npm packages, environment variables, server changes, or database migrations are required by this patch. The JPG is already generated; Python is only needed for future texture editing.

## Exact paths (relative to the Aradam project root)
- `client/src/pages/LandingPage.tsx` — original daily full-screen intro ring, 8 navigation nodes, central Enter action, video morph, scroll lock, and luxury homepage content.
- `client/src/styles/luxury.css` — existing luxury styling plus intro-specific hidden navigation and footer behavior.
- `client/scripts/generate-yarn-texture.py` — reproducible offline yarn atlas, continent dye palettes, adjacent-country shade assignment and thick twisted plies.
- `client/public/yarn-earth.jpg` — generated 2048 x 1024 atlas; required at runtime.
- `client/src/components/map/YarnGlobe.tsx` — sharper spherical rendering, revised lighting and versioned texture URL; retains purchase pins, destination selector and controls.
- `client/tests/swan-mark.test.cjs` — updates the regression test to expect the restored intro logo.

## Verify the intro
- Use a fresh private browser window, or open DevTools Console on the app's homepage and run `localStorage.removeItem('aradam:landing-intro-day'); location.reload();`.
- Verify the eight original navigation links, logo/Enter button, full-screen background and scroll lock. Click Enter: the background should shrink into the editorial homepage. Reload: the intro should not repeat until the next browser-local calendar day. Test a direct ring link, keyboard navigation, mobile and reduced motion.

## Verify World
- Open `/world`. The ocean is deep blue; North America gold; South America green; Europe ivory; Africa terracotta; Asia burgundy; Oceania teal; Antarctica pearl. Neighbouring mapped countries have contrasting related dyes where possible.
- Rotate and zoom; check that purchase pins remain aligned, selection works and no rear-hemisphere pins appear on the front. Test on mobile. Verify authorized private coordinates separately using existing credentials.
- The atlas uses the existing generalized Natural Earth outlines (177 polygons); small countries and islands may not appear. Transcontinental countries use one regional palette for this design. The globe is texture-based, not a physical 3D wool mesh.

## Optional: regenerate texture
From `client/`: `python -m pip install numpy pillow` then `python scripts/generate-yarn-texture.py`. On systems where Python is named python3, use python3 instead. The output replaces `public/yarn-earth.jpg`. Increment the texture URL version in YarnGlobe.tsx when deploying a new asset if caches are persistent.

## Validation
Nine existing client regression suites passed after the patch. These are dependency-light source and logic checks, not a browser test. Texture generation and offline spherical preview completed. Full production build, responsive browser inspection and live backend integrations are not verified in this environment. Test those in your staging setup before releasing.
