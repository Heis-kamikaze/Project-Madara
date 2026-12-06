# Map messaging and landing-page update

## Apply

This is the complete updated client source, with the original `.env` intentionally excluded. Copy your existing `.env` into the project root (or keep it when merging). No new dependencies or environment variables are needed. Use Node 24.12+ (as required by the existing locked Firebase dependencies).

## What changed

- `/world` now renders the same private piece registry as `/admin/piece-map` for signed-in staff with `authenticity:manage`. The existing public and precise order maps are unchanged. `inbox:send` is required to open the owner-message action; unassigned or already claimed codes do not offer it.
- The unclaimed total comes from `/map/pieces/summary` (`unconfirmed`), not the number of loaded rows. This total includes unused/unassigned codes; the separate known-owner count covers loaded records only. No new API fields, map pins or ownership inferences were introduced.
- **Message owner** uses the existing `/admin/messages` composer and `/inbox/send` mutation with the assigned owner UID and `pieceCodeId`. The recipient is read-only; the title, body, optional link and email option can be edited. Nothing sends automatically. The composer links back to the originating map. Existing server-side checks must remain enabled for the recipient, permissions, claim state and linked order eligibility.
- The landing intro is shown on the first landing-page visit per browser-local calendar day, even if a visitor refreshes without pressing Enter. It is stored in `localStorage` under `aradam:landing-intro-day`; if storage is unavailable, the in-memory fallback only works during the current document lifetime. It is not synchronized across devices/browser profiles and a new day takes effect on the next landing-page visit.
- The landing hero still tries muted, inline, looping autoplay unless reduced motion is enabled. A Play/Pause control works on the intro and normal hero, allowing a direct browser user gesture to start video if autoplay is blocked or reduced motion is preferred. Failed playback offers a retry. Video remains muted; the configured media/poster is unchanged.

## Validation

The dependency-light Node tests passed: `tests/map-landing.test.cjs`, `tests/order-map.test.cjs`, `tests/skeleton-motion.test.cjs`, `tests/toast.test.cjs`. The existing skeleton test had a whitespace-sensitive assertion that did not match the original CSS formatting; the assertion now accepts whitespace without modifying the CSS. The new tests use mocked React/API/media contracts; they do not send real inbox messages or render a real browser. Full build/lint and live browser/backend verification were blocked by npm registry DNS failure, missing cached packages, and Node 22.16.0 in the provided environment. The server source was not part of the upload.

Run on your development machine:

```sh
npm ci
npm run lint
npm run build
node tests/map-landing.test.cjs
node tests/order-map.test.cjs
node tests/skeleton-motion.test.cjs
node tests/toast.test.cjs
npm run dev
```

### Live acceptance checks

1. Sign in as a staff account with both registry and messaging permissions, open `/world`, check the total against the admin registry, and click Message owner on an assigned unclaimed code. Verify the recipient and code, edit the message and send to a test account. Confirm inbox delivery and optional email separately. Use Back to piece map to return. Repeat on `/admin/piece-map`.
2. Check anonymous/customer accounts, a staff account without registry permission, and a staff account without messaging permission. Confirm that private registry requests are never made by unauthorized accounts, that private data disappears on sign-out or identity change, and that direct server endpoint requests are rejected. Try sending after a test piece is claimed or its owner changes; server must reject stale reminders. Test pagination, unassigned codes, and summary errors.
3. Clear `aradam:landing-intro-day` from browser local storage, visit `/`, then reload without entering. The intro should be skipped on reload. Navigate away and back, reopen in another tab, and test the next local calendar day. Test direct ring navigation and Enter animation.
4. With a valid hero video configured, test permitted and blocked autoplay, Play/Pause on the intro and entered page, reduced motion, mobile Safari/Chrome, keyboard focus, and a bad video URL. Confirm the control can be clicked despite the intro overlay and the poster remains visible while loading.
