# 12 — Testing & Quality

Honest inventory of what is automated in this repo. There is **no CI, no E2E suite, and no backend/admin tests**. Quality is enforced by types, lint, builds, and manual smoke tests.

## Automated Checks by Package

| Package                | Type-check                         | Lint                         | Build                          | Tests                    |
| ---------------------- | ---------------------------------- | ---------------------------- | ------------------------------ | ------------------------ |
| `backend`              | `tsc` via `nest build`             | `eslint "{src,apps,libs,test}/**/*.ts" --fix` | `prisma generate && nest build` | none                     |
| `@wear-next/admin`     | `tsc --noEmit` (`check-types`)     | `eslint .`                   | `next build` (skips lint/types) | none                     |
| `mobile`               | `tsc --noEmit` (manual)            | `expo lint`                  | none (Metro on demand)         | none                     |
| `@wear-next/shared`    | `tsc --noEmit` (`type-check`)      | `pnpm eslint`                | `vite build`                   | **Vitest** (`vitest run`)|
| `@wear-next/ui`        | part of `vite build` (dts plugin)  | `pnpm eslint`                | `vite build`                   | none                     |
| `@wear-next/ui-native` | none                               | none                         | none                           | none                     |

## Verification Commands (run before declaring done)

```bash
cd /Users/borneel/Development/wear-next

# Backend
corepack pnpm --filter backend build

# Admin: build does NOT type-check or lint, so run all three
corepack pnpm --filter @wear-next/admin check-types
corepack pnpm --filter @wear-next/admin lint
corepack pnpm --filter @wear-next/admin build

# Mobile (no type-check script; call tsc directly)
corepack pnpm --filter mobile exec tsc --noEmit

# Shared
corepack pnpm --filter @wear-next/shared type-check
corepack pnpm --filter @wear-next/shared test
corepack pnpm --filter @wear-next/shared build

# UI library
corepack pnpm --filter @wear-next/ui build
```

### Why admin needs three commands

`apps/admin/next.config.ts` sets `eslint: { ignoreDuringBuilds: true }` and Next 15 does not fail the build on TypeScript errors in this setup. `next build` can therefore succeed with broken types or lint. Always run `check-types` and `lint` separately.

### Why mobile has no type-check script

`apps/mobile/package.json` defines only `start/dev/android/ios/web/lint`. Use:

```bash
corepack pnpm --filter mobile exec tsc --noEmit
```

The mobile tsconfig extends Expo's base and includes the `@/*` alias plus both workspace packages.

## Shared Package Tests (the only suite)

`packages/shared/tests/`:

| File            | Covers                                                                 |
| --------------- | ---------------------------------------------------------------------- |
| `auth.spec.ts`  | `loginSchema` / `registerSchema` — email format, password length, required names, optional phone |
| `sample.spec.ts`| Placeholder (`1 + 1 === 2`)                                            |

- Runner: **Vitest**, config `vitest.config.ts` (`environment: "node"`, `globals: true`, `include: ["tests/**/*.spec.ts"]`).
- These tests cover the auth schemas the mobile app actually uses; they do not test app behavior.

## Lint Configuration

| Package     | Config file                         | Notes                                                        |
| ----------- | ----------------------------------- | ------------------------------------------------------------ |
| backend     | `apps/backend/eslint.config.js`     | `@eslint/js` + `typescript-eslint` recommended; `--fix` in the script |
| admin       | `apps/admin/eslint.config.mjs`      | `eslint-config-next` core-web-vitals + TypeScript             |
| mobile      | `apps/mobile/eslint.config.js`      | `eslint-config-expo`                                          |
| shared / ui | `eslint.config.*` in each package   | base config; `pnpm eslint`                                    |

`turbo lint` runs every package's `lint` script (`backend`, `admin`, `mobile`, `shared`, `ui`). `ui-native` has no lint script.

## Build Outputs

| Target        | Output                  | Gitignored |
| ------------- | ----------------------- | ---------- |
| backend       | `apps/backend/dist/`    | yes        |
| admin         | `apps/admin/.next/`     | yes        |
| shared        | `packages/shared/dist/` | yes        |
| ui            | `packages/ui/dist/`     | yes        |
| mobile        | none (Metro cache)      | `.expo/`   |

Turbo `build` depends on `^build` and caches `.next/**` and `dist/**`.

## Manual Smoke Test — API

A fast end-to-end sanity pass against a running backend:

```bash
BASE=http://localhost:4000

curl -s $BASE/                                   # welcome text
curl -s -X POST $BASE/users/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"smoke@example.com","password":"secret123","firstName":"Smoke","lastName":"Test"}'

# capture token from the response, then:
TOKEN=<accessToken>
curl -s -X POST $BASE/wardrobe \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"apparel_name":"Test Tee","type":"Tops","material":"Cotton","color":"Black","season":"Summer","event":"Casual"}'
curl -s $BASE/wardrobe -H "Authorization: Bearer $TOKEN"
curl -s -X POST $BASE/calendar-events \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"title":"Dinner","type":"Casual","dateKey":"2026-12-2"}'
```

Admin smoke (fresh DB):

```bash
curl -s -X POST $BASE/admin/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"firstName":"Admin","lastName":"One","email":"admin-smoke@example.com","password":"secret123"}'
# first registration → role CEO; token works against /admin/*
curl -s $BASE/admin/dashboard/stats -H "Authorization: Bearer <adminToken>"
```

Remember the throttles: 10/min global, 5/min on `/admin/auth/*`, 30/min on `/admin/*`. Space requests or expect 429.

## Manual Smoke Test — Admin UI

1. `corepack pnpm --filter backend dev` + `corepack pnpm --filter @wear-next/admin dev`.
2. Open `http://localhost:3000` → redirected to `/login`.
3. Sign in with the seeded admin (or register; first = CEO).
4. Visit `/`, `/users`, `/users/<id>`, `/wardrobe`, `/events`, `/settings`.
5. Toggle dark mode in Settings; confirm persistence after reload.
6. As CEO, test a delete; as non-CEO, confirm the delete button is hidden.
7. Check the browser console for hydration errors.

## Manual Smoke Test — Mobile

1. Start backend and Expo; open on a simulator or device.
2. Splash → `/login`; register a new user.
3. Dashboard loads weather (allow location) or degrades gracefully.
4. Add a garment manually and via photo auto-tag.
5. Create/edit/delete a calendar event.
6. Ask the AI tab a question; confirm a reply and recommended items.
7. Settings: toggle celsius/dark mode; edit profile; delete account (wrong password first).

## Known Gaps

| Gap                                            | Impact                                                        |
| ---------------------------------------------- | ------------------------------------------------------------- |
| No backend unit/integration tests              | Guards, ownership scoping, and stats rely on manual testing    |
| No admin tests                                 | Auth gate, pagination, role gating unverified automatically    |
| No mobile tests                                | Dashboard state machine is untested                            |
| No E2E/Playwright                              | No cross-app regression safety                                 |
| No CI                                          | Checks are only as good as the developer running them          |
| No `check-types` for mobile/ui-native          | Type errors can slip in until an editor/build catches them     |
| Admin build ignores lint/types                 | `next build` alone is not a quality gate                       |
| No database migration tests                    | `db push` can silently change/destroy data                     |

## Adding Tests (recommended directions)

| Layer    | Suggested setup                                                              |
| -------- | ---------------------------------------------------------------------------- |
| Backend  | Jest or Vitest + `@nestjs/testing`; test guards with mocked `PrismaService`  |
| Admin    | Vitest + Testing Library for `lib/format.ts` and page logic                  |
| Mobile   | Jest + `jest-expo` + React Native Testing Library for tab components         |
| Shared   | Extend Vitest to `src/auth/auth.ts` first (highest value, no app deps)       |

If you add a suite, wire a root/Turbo `test` task and update [02](./02-architecture-and-monorepo-structure.md) and this file.

---

Last verified against: 2026-12-02 (working tree on `main`; every workspace `package.json`, `apps/admin/next.config.ts`, `apps/backend/eslint.config.js`, `apps/mobile/eslint.config.js`, `packages/shared/{vitest.config.ts,tests/*}`, `turbo.json`, absence of `.github/` and test dirs elsewhere).

Update trigger:

- A test suite or CI workflow is added.
- A script (`check-types`, `test`, `lint`) is added/renamed/removed.
- Build behavior changes (e.g. admin stops ignoring type errors).
