# 11 — Development Workflows

Practical, copy-pasteable workflows for running and working on **wear-next** locally. Commands run from the repo root (`/Users/borneel/Development/wear-next`) unless noted.

## Requirements

| Tool       | Version         | Source / note                                                                 |
| ---------- | --------------- | ----------------------------------------------------------------------------- |
| Node       | `>=22.13`       | root `package.json` `engines`                                                 |
| pnpm       | `11.13.0`       | root `packageManager`; use `corepack pnpm` (global pnpm is older)             |
| PostgreSQL | local install   | root `.env` `DATABASE_URL` (committed file points at port **5433**)           |
| OpenAI key | optional in dev | `apps/backend/.env` `OPENAI_API_KEY`; absent → vision simulation, chat errors |

There is **no** Redis or Docker requirement. CI runs on GitHub Actions (`.github/workflows/ci.yml`) and executes lint, type checks, build, and format checks. `.npmrc` pins `onlyBuiltDependencies` (including stale `lmdb`/`msgpackr-extract` entries) — do not remove without a working alternative.

## Install

```bash
cd /Users/borneel/Development/wear-next
corepack pnpm install
```

- `apps/backend` has a `postinstall: prisma generate`, so the Prisma client is generated automatically.
- Workspace layout: `apps/*` + `packages/*` (`pnpm-workspace.yaml`).
- `allowBuilds` in `pnpm-workspace.yaml` permits native builds for `@parcel/watcher`, `@prisma/engines`, `@swc/core`, `bcrypt`, `esbuild`, `prisma`, `unrs-resolver`.

## Environment Files

| File                 | Status     | Variables                                      |
| -------------------- | ---------- | ---------------------------------------------- |
| `/.env`              | committed  | `DATABASE_URL`, `JWT_SECRET`, `PORT`           |
| `/apps/backend/.env` | gitignored | `OPENAI_API_KEY` (and any backend overrides)   |
| `/apps/admin/.env*`  | gitignored | optional `BACKEND_URL`, `NEXT_PUBLIC_API_URL`  |
| `/apps/mobile/.env*` | not used   | mobile derives the API URL from Expo `hostUri` |

`.env` is gitignored globally, so the committed root `.env` is a local convenience — a fresh clone must create it:

```bash
# /.env
DATABASE_URL="postgresql://<user>:<pass>@localhost:5433/wearnext?schema=public"
JWT_SECRET="<any long random string>"
PORT=4000
```

Backend loads these via `dotenv/config` in `main.ts` plus `ConfigModule.forRoot({ isGlobal: true })`.

## Database Setup

The schema has **no migrations directory**. Apply it with `db push`:

```bash
# requires DATABASE_URL to point at a reachable Postgres database
corepack pnpm --filter backend exec prisma db push

# optional: default admin account
corepack pnpm --filter backend seed
```

- `db push` creates/updates all tables, enums, and cascades. It can drop data if a change is destructive; for production use real migrations.
- `seed` is idempotent by email: it creates `admin@wearnext.com` only if missing.
- Regenerate the client after schema edits: `corepack pnpm --filter backend exec prisma generate` (or re-run install).
- Inspect data: `corepack pnpm --filter backend exec prisma studio`.

### Local Postgres in one line (Homebrew example)

```bash
brew services start postgresql@15
createdb wearnext
# then set DATABASE_URL to that database
```

## Run Commands

### Everything at once

```bash
corepack pnpm dev        # turbo dev → backend + admin + mobile + package watchers
```

Turbo runs `dev` in **every** package that defines it: `backend`, `@wear-next/admin`, `mobile` (Expo), `@wear-next/shared`, and `@wear-next/ui`. Because Expo wants an interactive TTY, day-to-day work usually starts the apps individually in separate terminals instead.

### Individually

| Target              | Command                                                                             | URL / effect                    |
| ------------------- | ----------------------------------------------------------------------------------- | ------------------------------- |
| Backend             | `corepack pnpm --filter backend dev`                                                | `http://localhost:4000` (watch) |
| Backend (prod-like) | `corepack pnpm --filter backend build && corepack pnpm --filter backend start:prod` | `node dist/src/main`            |
| Admin               | `corepack pnpm --filter @wear-next/admin dev`                                       | `http://localhost:3000`         |
| Admin (prod)        | `corepack pnpm --filter @wear-next/admin build` then `start`                        | `next start -p 3000`            |
| Mobile              | `corepack pnpm --filter mobile dev`                                                 | Expo / Metro, default 8081      |
| Mobile iOS          | `corepack pnpm --filter mobile ios`                                                 | simulator                       |
| Mobile Android      | `corepack pnpm --filter mobile android`                                             | emulator                        |
| Mobile web          | `corepack pnpm --filter mobile web`                                                 | static web output               |

### Root scripts

| Script         | Command                                                    |
| -------------- | ---------------------------------------------------------- |
| `build`        | `turbo build`                                              |
| `dev`          | `turbo dev`                                                |
| `lint`         | `turbo lint`                                               |
| `check-types`  | `turbo check-types`                                        |
| `format`       | `prettier --write` on ts/tsx/md/js/json                    |
| `format:check` | `prettier --check` on ts/tsx/md/js/json                    |
| `clean`        | `rm -rf node_modules` (does **not** remove app build dirs) |

## Ports

| Service        | Port | Config                                       |
| -------------- | ---- | -------------------------------------------- |
| NestJS backend | 4000 | `process.env.PORT \|\| 4000`, host `0.0.0.0` |
| Next.js admin  | 3000 | hardcoded `-p 3000` in scripts               |
| Expo / Metro   | 8081 | Expo default                                 |
| PostgreSQL     | 5433 | value in root `.env`                         |

Admin calls `/admin/*` same-origin; `next.config.ts` rewrites to `BACKEND_URL ?? http://localhost:4000`. Mobile builds `http://<expo-host-ip>:4000`.

## Daily Workflow

1. Pull and `corepack pnpm install` if `pnpm-lock.yaml` changed.
2. Start Postgres; verify `DATABASE_URL`.
3. `corepack pnpm --filter backend dev` (terminal 1).
4. `corepack pnpm --filter @wear-next/admin dev` (terminal 2).
5. `corepack pnpm --filter mobile dev` (terminal 3).
6. After schema edits: `db push` + `prisma generate`, then restart the backend.
7. Before finishing: run the checks in [12](./12-testing-and-quality.md).

## Common Tasks

### Add a database field

```bash
# edit apps/backend/prisma/schema.prisma
corepack pnpm --filter backend exec prisma db push
corepack pnpm --filter backend exec prisma generate
# update backend service selects, admin types/UI, mobile usage
```

### Reset the database (destructive)

```bash
corepack pnpm --filter backend exec prisma db push --force-reset
corepack pnpm --filter backend seed
```

### Log in to the admin panel

- Use the seed account (`admin@wearnext.com` / `admin123456`) or register at `/login` → **Create Admin**.
- The **first** admin in an empty database becomes `CEO`; later registrations are `PROJECT_MANAGER`.
- Only `CEO` can delete users/items/events.

### Hit the API directly

```bash
curl http://localhost:4000/
curl -X POST http://localhost:4000/users/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"you@example.com","password":"secret123"}'
```

Use the returned token as `Authorization: Bearer <token>`. See [04](./04-backend-api.md) for all routes.

### Change the mobile backend host

The mobile app derives the host from Expo's `hostUri`. If a device cannot reach the API:

1. Ensure the phone and dev machine are on the same network.
2. Start Expo with `--host lan` (or tunnel) so `hostUri` reflects a reachable IP.
3. Confirm the backend listens on `0.0.0.0:4000` and the firewall allows it.

## Troubleshooting

| Symptom                                            | Cause / fix                                                                                                         |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `429 Too Many Requests` in dev                     | Global throttle is 10 req/min/IP (admin 30, admin auth 5). Wait a minute or raise limits temporarily.               |
| Admin shows “Loading admin panel…” forever         | `ready` never flips because localStorage threw; check the browser console.                                          |
| Admin API 404s on `/admin/*`                       | Backend not running, wrong `BACKEND_URL`, or `NEXT_PUBLIC_API_URL` bypassing the proxy.                             |
| `Can't reach database server`                      | Postgres not running or `DATABASE_URL` wrong port/db.                                                               |
| Prisma “table does not exist”                      | Run `prisma db push`.                                                                                               |
| AI chat fails, vision says “Simulated Classic Tee” | `OPENAI_API_KEY` missing. Vision simulates; chat needs the key.                                                     |
| Mobile cannot reach backend                        | Wrong `hostUri`/LAN; see “Change the mobile backend host”.                                                          |
| Metro “Invalid hook call” / duplicate React        | A second React/React Native got hoisted; keep `metro.config.js` `extraNodeModules` and run `corepack pnpm install`. |
| Expo cache weirdness                               | `corepack pnpm --filter mobile dev` already runs `expo start --clear`.                                              |
| `@wear-next/ui` changes not appearing              | Admin aliases to source; restart `next dev` if Tailwind cached classes.                                             |
| Stale Turbo cache after refactor                   | Delete `.turbo/` (gitignored) or run `turbo build --force`.                                                         |
| `next build` passes but types are broken           | Next build ignores ESLint/type errors here; run `check-types` explicitly.                                           |

## Workspace Command Cheat Sheet

```bash
corepack pnpm --filter backend <script>
corepack pnpm --filter @wear-next/admin <script>
corepack pnpm --filter mobile <script>
corepack pnpm --filter @wear-next/shared <script>
corepack pnpm --filter @wear-next/ui <script>
corepack pnpm --filter @wear-next/ui-native <script>   # e.g. check-types
```

---

Last verified against: 2026-12-02 (working tree on `main`; root `README.md`, `package.json`, `pnpm-workspace.yaml`, `.npmrc`, `.env` keys, `turbo.json`, `.prettierignore`, `.github/workflows/ci.yml`, every workspace `package.json`, `apps/backend/{main.ts,prisma.config.ts,prisma/seed.ts}`, `apps/admin/next.config.ts`, `.gitignore`).

Update trigger:

- Scripts, ports, env variables, package manager, or workspace globs change.
- Database setup switches to migrations.
- A troubleshooting row becomes obsolete.
