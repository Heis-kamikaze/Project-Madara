# Aradam — Atelier design refresh

## Direction
Quiet luxury, editorial fashion photography and the visual restraint of a private atelier. The original light and dark palette is unchanged, including ivory, espresso, bronze and burgundy. The swan emblem, radial navigation and introductory video sequence remain intact.

## Design system
- The existing Bodoni Moda font is now used for editorial headings and the existing Hanken Grotesk font for interface copy, navigation and practical labels. System and serif fallback stacks remain available if Google Fonts cannot load.
- 2px corners, hairline dividers, deliberate white space, tailored rectangular actions, accessible focus indicators, uppercase bronze captions and restrained photographic hover transitions. Circular navigation, icon controls, map markers and colour swatches retain their functional shapes.
- `src/styles/aradam.css` contains the shared palette and component primitives. `src/styles/atelier.css` is the new editorial refinement layer. Both are imported once in `src/index.css`.

## Experience
- Landing: larger runway stage, editorial headline and house-selection heading. The original intro and content order are unchanged.
- Collections, Singles, Museum, Community and Team: visible editorial mastheads, improved image spacing and understated captions. Product tiles remain photograph and price only, as specified in the existing project. Archive, sort, filter and search behavior is retained.
- Collection and piece detail: strengthened display typography, price separation and size selection. Existing media, stories, horizontal collection rails and ordering rules remain intact.
- Membership, checkout, staff and support: shared typography and forms, more legible titles, flatter panels and consistent controls. Checkout keeps its two-column desktop layout.
- Mobile: existing radial navigation and desktop breakpoints remain. Media hover respects reduced motion, and the mobile mastheads and fields adapt to smaller viewports.

## Installation
The archive excludes the local `client/.env` file to avoid redistributing environment configuration. Copy your original `client/.env` back into the client directory, or configure it using `.env.example`. The server files and the client's package manifests and lockfile are unchanged. Archived page sources under `src/pages/arch` are untouched; the router continues to use the active pages.

From the project root:

```sh
cd client
npm ci
npm run dev
# Production check
npm run build
npm run test:admin-dashboard
```

Use the Node version supported by the locked dependencies (some Firebase packages require Node >=24.12.0).

## Validation
- 177 TypeScript/TSX source files parsed with no syntax diagnostics.
- Modified stylesheets passed a top-level CSS parsing check.
- All 50 existing colour token declarations match the original source exactly.
- Existing admin dashboard regression test passed.
- The full Vite build and live browser QA could not be completed in the editing environment: the required npm packages were unavailable, and the build reported missing `vite/client` and `node` type definitions. Verify the production build and responsive layouts with the original backend and configured environment before deployment.
