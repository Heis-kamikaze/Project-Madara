# Aradam client — animation integration and dark mode

## Installation and run

Use Node.js 24.12.0 or later in the Node 24 LTS line (the locked Firebase packages declare this minimum). From the `client` directory:

```sh
npm ci
npm run lint
npm run build
npm run dev
```

Use your configured API and Firebase environment. The original `.env`, `.env.example`, `package.json`, and `package-lock.json` are retained unchanged; keep the archive private if the environment file contains sensitive configuration. The client archive does not supply the backend server or authenticated test accounts. Do not treat any verification below as a live API or authentication test.

## Animation integration

The full input client contained `src/lib/anim.ts` and declared GSAP dependencies but had not received the previous animation changes. All 30 differing/new animation source files from the previous archive were merged against the original source snapshot: no three-way conflicts were found. The source guide and animation notes are included. The supplied `anim.ts` is byte-for-byte unchanged. Existing CSS-driven radial and Landing intro transitions are preserved. Refer to `ANIMATION_IMPLEMENTATION.md` for the detailed animation coverage and acceptance checklist.

## Appearance

Open **Account (`/account`) → Appearance → Dark mode**. The switch has a stable accessible label and `aria-checked`, supports normal button keyboard activation, and does not submit the profile form or call the API. The desktop account link is unchanged; a mobile-only Account link in the footer provides an additional way to reach the setting.

- First visit: follow the OS color scheme, including changes during the session.
- Explicit switch: set the root `data-theme` immediately, store `light` or `dark` under `aradam.theme` in localStorage, and retain that preference across navigation, sign-out and subsequent visits in the same browser/origin. Other tabs receive storage events. If storage is unavailable, the choice works for the current session only. Clear the saved key to restore system following (there is no third switch state in the profile UI).
- `index.html` applies the saved/system theme before the stylesheet/React startup; `src/main.tsx` initializes system and storage listeners. `src/theme/theme.ts` exports `getTheme`, `setTheme`, `subscribeTheme` and `initializeTheme`. `ThemeToggle.tsx` uses `useSyncExternalStore` so the control follows changes without remounting the application.
- The app uses its existing Tailwind v4 semantic token architecture. `src/styles/aradam.css` defines a warm charcoal/ivory/gold dark palette and theme-aware surface tokens for fields, cards and icon buttons. Root variables affect public, account and staff routes. Existing intentional dark video, map, concierge and radial menu surfaces retain their dark brand colors in both modes, with independent high-contrast foreground and scrim tokens. No image inversion or global GSAP color tweens. Archived (`src/pages/arch`) pages remain untouched and are not registered in the active router.

## Validation results

| Check | Result |
| --- | --- |
| TypeScript parser, all 156 `src` TS/TSX files | PASS, zero syntax diagnostics |
| Local relative static and lazy import paths | PASS, 548 checked, zero unresolved |
| Dependency declarations in manifest and lockfile | PASS, exact match |
| Supplied `anim.ts` integrity | PASS, byte-for-byte identical |
| Standalone strict TypeScript check of `theme.ts` with DOM types | PASS (global compiler, isolated type roots) |
| CSS compilation and theme utility generation | PASS with locally installed Tailwind 4.1.10, not the project's locked 4.3.5 |
| Chromium isolated CSS/theme fixture | PASS: computed light/dark surfaces and inputs, fixed dark brand panel, system theme changes, preference override, switch callback/keyboard activation, reduced-motion transition CSS, startup with a pre-existing preference, and storage-denied fallback |
| `npm ci` | BLOCKED: registry DNS resolution failures (`EAI_AGAIN`), npm exited unsuccessfully; Node 22.16.0 also does not meet the locked Firebase engine requirement |
| `npm run build` | BLOCKED: dependency install incomplete; missing `vite/client` and `node` types |
| `npm run lint` | BLOCKED: ESLint not installed |
| Full React app/GSAP browser test, real storage across reloads/tabs, API/auth flows | NOT VERIFIED |

The browser fixture was isolated from the app: it used actual compiled design CSS, the head bootstrap and transpiled theme module, a plain test switch, and mocked storage. Browser network navigation was blocked by the environment. It did not mount the actual React profile, run GSAP, or verify real localStorage persistence/cross-tab events. The source checks are not a substitute for a successful full project build or lint.

## Acceptance checks after installing dependencies

1. Run the lint and production build commands above. Sign in and visit `/account`; confirm dark mode can be changed without saving profile details and with no API request. Tab to the switch and press Space/Enter.
2. Verify the selected theme on public routes, account routes, staff tools, form controls, mobile radial menu, search and concierge overlays. Check mobile footer account access, no unreadable text on artwork/video, and both button states. Reload, sign out and navigate; confirm the saved theme remains. Open two tabs, change the switch in one and confirm the other follows. Clear `aradam.theme` and verify OS theme following.
3. With reduced motion on, confirm the theme switch has no thumb transition and GSAP entrances/scroll movement are skipped. With normal motion, exercise delayed-data lists, scroll-triggered cards, filters and pagination, topbar direction changes, overlay Escape/backdrop/close, calendar month changes and new chat bubbles.
4. Check Landing intro and hero transitions, mobile fixed radial geometry and search behavior; test routes with actual API data. Use `gsap.globalTimeline.timeScale(0.2)` in the development console to inspect motion; `timeScale(1)` restores normal speed.
