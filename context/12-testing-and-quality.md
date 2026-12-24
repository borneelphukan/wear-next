# 12 — Testing & Quality

Honest inventory of what is automated in this repo. CI (`.github/workflows/ci.yml`) runs lint, type checks, build, and format checks. There is **no E2E suite, no backend integration tests, and no admin tests**; the Rust crate has only a small set of unit tests. Deeper quality is still enforced by manual smoke tests.

## Automated Checks by Package

| Package                | Type-check                     | Lint                                                      | Build                           | Tests                     |
| ---------------------- | ------------------------------ | --------------------------------------------------------- | ------------------------------- | ------------------------- |
| `backend`              | `cargo check` (`check-types`)  | `cargo fmt --check` + `cargo clippy -D warnings` (`lint`) | `cargo build --release`         | **`cargo test`** (unit)   |
| `@wear-next/admin`     | `tsc --noEmit` (`check-types`) | `eslint .`                                                | `next build` (skips lint/types) | none                      |
| `mobile`               | `tsc --noEmit` (`check-types`) | `expo lint`                                               | none (Metro on demand)          | none                      |
| `@wear-next/shared`    | `tsc --noEmit` (`check-types`) | `pnpm eslint`                                             | `vite build`                    | **Vitest** (`vitest run`) |
| `@wear-next/ui`        | `tsc --noEmit` (`check-types`) | `pnpm eslint`                                             | `vite build`                    | none                      |
| `@wear-next/ui-native` | `tsc --noEmit` (`check-types`) | none                                                      | none                            | none                      |

## Verification Commands (run before declaring done)

```bash
cd /Users/borneel/Development/wear-next

# Everything (what CI runs)
corepack pnpm lint
corepack pnpm check-types
corepack pnpm build
corepack pnpm format:check

# Shared test suite
corepack pnpm --filter @wear-next/shared test

# Rust backend checks
corepack pnpm backend:test
corepack pnpm backend:lint
```

`corepack pnpm check-types` covers every workspace, including mobile, `ui`, and `ui-native`. `corepack pnpm build` builds the Rust backend, admin, shared, and ui packages; mobile has no production build script. The Rust backend is not wired into Turbo's `test` task (there is no root `test` script); run `backend:test` explicitly.

### Why admin needs an explicit type-check

`apps/admin/next.config.ts` sets `eslint: { ignoreDuringBuilds: true }` and Next 15 does not fail the build on TypeScript errors in this setup. `next build` can therefore succeed with broken types or lint. Always run `check-types` and `lint` separately.

### Mobile, ui, and ui-native type checks

All three now expose a `check-types` script and participate in the root Turbo task:

```bash
corepack pnpm --filter mobile check-types
corepack pnpm --filter @wear-next/ui check-types
corepack pnpm --filter @wear-next/ui-native check-types
```

The mobile tsconfig extends Expo's base and includes the `@/*` alias plus both workspace packages.

## Test Suites

`packages/shared/tests/` (Vitest):

| File             | Covers                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------ |
| `auth.spec.ts`   | `loginSchema` / `registerSchema` — email format, password length, required names, optional phone |
| `sample.spec.ts` | Placeholder (`1 + 1 === 2`)                                                                      |

- Runner: **Vitest**, config `vitest.config.ts` (`environment: "node"`, `globals: true`, `include: ["tests/**/*.spec.ts"]`).
- These tests cover the auth schemas the mobile app actually uses; they do not test app behavior.

Rust backend (`apps/backend/src/**`):

- `cargo test` runs unit tests, e.g. the bcrypt hash/verify round-trip in `src/auth/password.rs`.
- `corepack pnpm backend:test` wraps `cargo test`; there is no integration/E2E harness. The `backend` package also exposes `test:db` (`RUN_DB_TESTS=1 cargo test`), but no `RUN_DB_TESTS`-gated tests exist yet.

## Lint Configuration

| Package     | Config file / tool                | Notes                                                       |
| ----------- | --------------------------------- | ----------------------------------------------------------- |
| backend     | `cargo fmt` + `cargo clippy`      | `lint` script runs fmt check then clippy with `-D warnings` |
| admin       | `apps/admin/eslint.config.mjs`    | `eslint-config-next` core-web-vitals + TypeScript           |
| mobile      | `apps/mobile/eslint.config.js`    | `eslint-config-expo`                                        |
| shared / ui | `eslint.config.*` in each package | base config; `pnpm eslint`                                  |

`turbo lint` runs every package's `lint` script (`backend`, `admin`, `mobile`, `shared`, `ui`). `ui-native` has no lint script.

## Build Outputs

| Target  | Output                  | Gitignored |
| ------- | ----------------------- | ---------- |
| backend | `apps/backend/target/`  | yes        |
| admin   | `apps/admin/.next/`     | yes        |
| shared  | `packages/shared/dist/` | yes        |
| ui      | `packages/ui/dist/`     | yes        |
| mobile  | none (Metro cache)      | `.expo/`   |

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

1. `corepack pnpm backend:dev` + `corepack pnpm --filter @wear-next/admin dev`.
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

| Gap                            | Impact                                                      |
| ------------------------------ | ----------------------------------------------------------- |
| No backend integration tests   | Guards, ownership scoping, and stats rely on manual testing |
| No admin tests                 | Auth gate, pagination, role gating unverified automatically |
| No mobile tests                | Dashboard state machine is untested                         |
| No E2E/Playwright              | No cross-app regression safety                              |
| Admin build ignores lint/types | `next build` alone is not a quality gate                    |
| No database migration tests    | SQLx migrations are only exercised by running `db:migrate`  |

## Adding Tests (recommended directions)

| Layer   | Suggested setup                                                                                        |
| ------- | ------------------------------------------------------------------------------------------------------ |
| Backend | `cargo test` with `sqlx::test` or an isolated test DB; extract common handlers into testable functions |
| Admin   | Vitest + Testing Library for `lib/format.ts` and page logic                                            |
| Mobile  | Jest + `jest-expo` + React Native Testing Library for tab components                                   |
| Shared  | Extend Vitest to `src/auth/auth.ts` first (highest value, no app deps)                                 |

If you add a suite, wire a root/Turbo `test` task and update [02](./02-architecture-and-monorepo-structure.md) and this file.

---

Last verified against: 2026-12-13 (working tree on `main`; root `package.json`, `turbo.json`, `.github/workflows/ci.yml`, every workspace `package.json`, `apps/backend/{Cargo.toml,package.json,src/auth/password.rs}`, `apps/admin/next.config.ts`, `apps/mobile/eslint.config.js`, `packages/shared/{vitest.config.ts,tests/*}`; no E2E or backend/admin test dirs).

Update trigger:

- A test suite or CI workflow is added.
- A script (`check-types`, `test`, `lint`) is added/renamed/removed.
- Build behavior changes (e.g. admin stops ignoring type errors).
