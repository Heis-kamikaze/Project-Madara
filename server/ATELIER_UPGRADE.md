# Atelier upgrade — server change-only patch

Baseline: the supplied server plus `Aradam_Server_Order_Map_Changes.zip` from the preceding delivery. Merge at the server root. Do not replace unrelated local changes. There are no new npm dependencies; package.json adds index deploy/list and focused test scripts. Keep the existing lockfile. No production operations, credentials, environment files, generated build output or service-account keys are included.

## Firestore index deployment

The reported consultations query (`userId ASC, createdAt DESC, __name__ DESC`) already had the correct composite index definition in the supplied manifest. Firestore automatically appends `__name__` in the direction of the last ordered field; no third explicit field is necessary. The missing-index error indicates the target database lacks a ready index (or it is building). All composite query patterns in the supplied server were reviewed: the eight existing definitions are retained and a ninth is added for `authenticityCodes` (`status ASC, createdAt DESC`). Single-field queries rely on Firestore's normal automatic single-field indexes. Future query changes may require additional indexes.

From the server root (with Firebase CLI credentials for the target project):

```sh
npx --yes firebase-tools@latest login
npm run indexes:deploy -- --project project-akatsuki-0ex
```

Equivalent direct command:

```sh
npx --yes firebase-tools@latest deploy --only firestore:indexes --project project-akatsuki-0ex
```

No `--force`: review any prompt about deleting indexes and decline deletion of indexes required by other deployments. If the target has additional live indexes, merge their definitions into the source manifest first. This deploys index definitions only, not Firestore rules, storage rules, app code or data. Check the default database's **Firestore Database → Indexes** console and wait until each required composite is Enabled/ready; deployment requests creation but does not guarantee build completion. `npm run indexes:list -- --project project-akatsuki-0ex` lists deployed definitions. Deploy against each other environment separately. `npm run test:indexes` verifies the audited manifest locally.

## Registry API

All new map endpoints have private/no-store response headers, token revocation and current Firebase role checks, and audit events. Existing `/map/regions` and `/map/orders/*` are preserved. The server is authoritative; client permission checks are supplemental.

| Method | Path (under `/api/v1/map`) | Required permissions |
|---|---|---|
| GET | `/pieces/summary` | authenticity:manage |
| GET | `/pieces/codes?status=unclaimed&limit=50&cursor=...` | authenticity:manage |
| PUT | `/pieces/codes/:id/assignment` | authenticity:manage + orders:read |

The summary uses Firestore aggregate counts on `authenticityCodes.status` and normalizes/group-sums existing anonymous `mapRegions` country counts. It does not retrieve or infer a per-owner claim location. Code listings use a status+createdAt index, cursor pagination and explicit DTOs; confirmed records omit owner/claimedBy identifiers. `orderId` is optional on existing authenticity documents; no mass migration is required. The map cannot reconstruct exact claim coordinates because they were never collected. The existing exact shipping-order map remains available separately for staff with `orders:read`.

Assignment body: `{ "orderId": "actual-order-document-id" }`. A transaction checks the QR is unclaimed, standard (not custom), unreserved, that the order is paid and eligible, that the product belongs to the order, that the user exists and that all assigned QR codes for the product remain within the purchased quantity. Existing assignments to the same order are idempotent. Assignment sets `ownerUid`, `orderId` and `assignedAt`. The existing claim transaction already enforces `ownerUid`, so the reserved code cannot be claimed by a different account. There is no automatic guessing or historical backfill of unknown physical QR-to-order associations; staff must supply the actual printed code. Custom pieces already have a reserved owner. Existing public verify responses do not expose these assignment fields. Existing Firestore rules deny all direct client reads/writes; no change is required.

The existing `POST /api/v1/inbox/send` accepts optional `pieceCodeId`. Ordinary messages retain existing behavior. A piece reminder rechecks current `inbox:send` and `authenticity:manage` permissions, the code remains unclaimed, the recipient is its reserved owner, and any linked order remains eligible. It then uses the original `inbox.sendMessage` service and audits the code ID. The email mirror is best effort, exactly as before; successful API response confirms inbox creation, not email delivery. Reminders are manual and conditional; if a claim occurs immediately after validation, the conditional wording remains appropriate. No bulk send or automation is introduced.

## Deploy and test

Use Node 24.12+ LTS to satisfy the supplied locked dependencies across the projects. Run `npm ci`, `npm run test:indexes`, `npm run test:piece-map`, `node tests/order-map-routes.test.cjs`, `node tests/order-map.test.cjs`, `npm run typecheck`, and `npm run build`. Deploy index definitions and wait for readiness before deploying server/client. The mocked tests exercise actual registered handlers/services but substitute Firebase/Express/Zod validation and do not contact production. Full dependency installation/build/typecheck, actual Firebase query execution, live email, and deployment are unverified: npm registry DNS failed and packages were unavailable offline. Local syntax checks, import checks, index manifest test, piece-map and order-map mocked route tests passed. No production data was accessed or modified.
