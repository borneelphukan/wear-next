# 01 — Project Overview

## What Is WearNext?

WearNext is an **AI-powered personal wardrobe manager**. Users photograph their clothing, the app auto-tags each item (type, material, color, season, occasion), then the AI stylist recommends outfits using the user's real wardrobe plus live weather and calendar events. Staff manage users and platform content through a separate admin panel.

It is a **three-app monorepo**:

| App            | Package            | Stack                                              | Audience       | Port (default)         |
| -------------- | ------------------ | -------------------------------------------------- | -------------- | ---------------------- |
| `apps/mobile`  | `mobile`           | Expo 54, React Native 0.81, React 19, NativeWind 4 | End users      | Expo dev server (8081) |
| `apps/admin`   | `@wear-next/admin` | Next.js 15 App Router, React 19, Tailwind 4        | Staff / admins | 3000                   |
| `apps/backend` | `backend`          | Rust, Axum 0.8, SQLx 0.9, PostgreSQL, OpenAI       | Both clients   | 4000                   |

## One-Line Summary

An Expo consumer app + Next.js admin panel sharing a React UI library and Zod schemas, backed by a Rust/Axum/SQLx/PostgreSQL API with JWT auth, wardrobe and calendar CRUD, and an OpenAI-powered styling assistant.

## What Exists (Completed Features)

| Area               | Features                                                                                                                                      |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Consumer auth      | Email/password register + login (bcrypt, JWT), session persisted in AsyncStorage, profile edit, account deletion with password                |
| Wardrobe           | Create/read/update/delete garments; fields: name, photo, type, material, color, season, event; search + filters by type/color/material/season |
| AI apparel tagging | Upload/capture a photo → OpenAI vision classifies the garment into allowed enum values → prefills the add-item drawer                         |
| AI stylist chat    | Chat with wardrobe + weather context; JSON contract returns `reply` and `recommendedItems`; chat history cached on device                     |
| Calendar           | Monthly calendar, per-day events, create/edit/delete events with title, type, time range, `dateKey`                                           |
| Weather            | Device location via `expo-location`, live conditions from Open-Meteo, reverse-geocoded city, hourly cache, celsius/fahrenheit                 |
| Home dashboard     | Greeting, weather summary, AI style statement, outfit suggestion built from wardrobe photos, today's agenda                                   |
| Settings (mobile)  | Profile edit, push toggle (local only), celsius toggle, dark mode, password-confirmed account deletion                                        |
| Admin auth         | Separate `Admin` table; register (first admin becomes CEO, later ones PROJECT_MANAGER), login, JWT session in localStorage                    |
| Admin dashboard    | Counts of users / wardrobe items / events plus recent users, recent items, recent events                                                      |
| Admin users        | Paginated + searchable user list, user detail (wardrobe/events/devices), CEO-only delete                                                      |
| Admin wardrobe     | Paginated + searchable items, aggregate stats by type/material/color/season, CEO-only delete                                                  |
| Admin events       | Paginated + searchable events, aggregate stats by type/unique users, CEO-only delete                                                          |
| Admin settings     | Dark mode, role change, account deletion (last-CEO protection), logout                                                                        |
| Platform           | Global rate limiting (10 req/min), stricter admin limits, CORS enabled, 50 MB body limit                                                      |

## What Does NOT Exist

Do not invent or assume any of these:

- No website/marketing app.
- No Redis, queues, websockets, or background workers.
- No refresh-token rotation, OTP, email verification, or password-reset flow in this repo.
- No payments, subscriptions, marketplace, CRM, HR, poultry/cattle/farm modules.
- No Docker/containers; CI runs on GitHub Actions (lint, types, build, format).
- SQLx migrations live in `apps/backend/migrations/`; there is no Jest/Playwright/E2E suite (the Rust crate has only unit tests).
- No image/file storage service — wardrobe `photo` is a string (local URI or URL) stored directly in Postgres.

## Relationship to `graminate-crm`

The monorepo began as a copy of `graminate-crm`'s shared packages, renamed:

| Source                         | Destination            | Notes                                            |
| ------------------------------ | ---------------------- | ------------------------------------------------ |
| `@graminate/ui`                | `@wear-next/ui`        | Web React / Radix / Tailwind 4 component library |
| `@graminate/shared`            | `@wear-next/shared`    | Zod auth schemas                                 |
| old React Native UI components | `@wear-next/ui-native` | Preserved for the mobile app only                |

The Angular admin that originally lived in `apps/admin` was removed after `apps/admin` was rebuilt with Next.js. Git history still contains it.

## Tech Stack

| Layer           | Technology                                                                                               |
| --------------- | -------------------------------------------------------------------------------------------------------- |
| Monorepo        | Turborepo 2, pnpm workspaces, Node `>=22.13`, `pnpm@11.13.0`                                             |
| Backend         | Rust, Axum 0.8, Tokio, SQLx 0.9 (`postgres` + `chrono` + `migrate`), bcrypt, jsonwebtoken HS256, reqwest |
| Database        | PostgreSQL (local, port 5433 in the committed root `.env`)                                               |
| AI              | OpenAI SDK, model `gpt-4o-mini` (chat + vision)                                                          |
| Admin frontend  | Next.js 15 App Router, React 19, TypeScript, Tailwind CSS 4                                              |
| Mobile frontend | Expo 54, expo-router 6, React Native 0.81, NativeWind 4, React 19                                        |
| Shared web UI   | Radix UI primitives, CVA, Tailwind 4, Vite library build                                                 |
| Shared schemas  | Zod 3, Vitest                                                                                            |
| Language        | TypeScript throughout                                                                                    |

## Repository Root Files

| Path                  | Purpose                                                                                                    |
| --------------------- | ---------------------------------------------------------------------------------------------------------- |
| `README.md`           | Project overview, setup, and root commands                                                                 |
| `package.json`        | Root scripts (`build`, `dev`, `lint`, `check-types`, `format`, `format:check`, `clean`), Turbo/TS dev deps |
| `pnpm-workspace.yaml` | Workspace globs (`apps/*`, `packages/*`) + `allowBuilds` allow-list                                        |
| `pnpm-lock.yaml`      | Single lockfile for all seven workspace projects                                                           |
| `turbo.json`          | `build`, `lint`, `check-types`, `dev` task pipeline                                                        |
| `.npmrc`              | `onlyBuiltDependencies` for native postinstall packages                                                    |
| `.env`                | Root env (`DATABASE_URL`, `JWT_SECRET`, `PORT`) consumed by backend `dotenv`                               |
| `.gitignore`          | Ignores `node_modules`, `.next`, `dist`, `.expo`, `.turbo`, `.env`, `*.tsbuildinfo`                        |
| `.prettierignore`     | Excludes build output, lockfile, and dependency directories from Prettier                                  |
| `.github/workflows/`  | CI pipeline (`ci.yml`)                                                                                     |
| `apps/backend/.env`   | Backend-local env incl. `OPENAI_API_KEY` (gitignored)                                                      |
| `context/`            | This documentation set                                                                                     |

## Quickstart (short form — full detail in [11](./11-development-workflows.md))

```bash
cd /Users/borneel/Development/wear-next

corepack pnpm install                 # installs JS workspaces (Rust deps build via cargo)

# Postgres must be running and DATABASE_URL must point at a real database.
corepack pnpm db:migrate             # cargo run --bin migrate (SQLx migrations)
corepack pnpm db:seed                # optional default admin

corepack pnpm dev                     # turbo: backend + admin + mobile + package watchers
# or run individually (recommended for mobile):
corepack pnpm backend:dev             # http://localhost:4000
corepack pnpm --filter @wear-next/admin dev   # http://localhost:3000
corepack pnpm --filter mobile dev     # Expo
```

Default seeded admin (from `apps/backend/src/bin/seed.rs`): `admin@wearnext.com` / `admin123456` unless `ADMIN_EMAIL` / `ADMIN_PASSWORD` are set.

## Environment Summary

| Var                              | Where                | Purpose                                                  |
| -------------------------------- | -------------------- | -------------------------------------------------------- |
| `DATABASE_URL`                   | root `.env`, backend | PostgreSQL connection (root `.env` uses port 5433)       |
| `JWT_SECRET`                     | root `.env`, backend | Signing secret; code falls back to a hardcoded dev value |
| `PORT`                           | root `.env`, backend | API port, default `4000`                                 |
| `OPENAI_API_KEY`                 | `apps/backend/.env`  | Enables real AI; absent → simulated vision, chat errors  |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | backend seed         | Seed admin overrides                                     |
| `BACKEND_URL`                    | admin runtime        | Next.js rewrite target, default `http://localhost:4000`  |
| `NEXT_PUBLIC_API_URL`            | admin runtime        | If set, API calls bypass the proxy and use this origin   |
| `NEXT_PUBLIC_*`                  | admin                | Inlined at build time by Next.js                         |

## Ports

| Service           | Port | Notes                                                                |
| ----------------- | ---- | -------------------------------------------------------------------- |
| Rust/Axum backend | 4000 | `PORT` env (default 4000), host `0.0.0.0`                            |
| Next.js admin     | 3000 | `next dev -p 3000` / `next start -p 3000`                            |
| Expo dev server   | 8081 | Default Expo/Metro port; mobile API derives host from Expo `hostUri` |
| PostgreSQL        | 5433 | Value in committed root `.env` (local install may differ)            |

## Non-Goals / Scope Guardrails

- **Admin is staff-only.** It never uses the consumer `User` login; it has its own `Admin` table and token.
- **Packages are shared, not published.** Everything is `"private": true` and resolved via workspace.
- **Mobile is the only consumer client.** There is no web consumer app.
- **`shared` is intentionally small.** It contains only the auth schemas (`loginSchema`, `registerSchema`). Do not assume CRM/farm/finance schemas exist.
- **No Docker/containers.** CI runs types, lint, build, and format checks; runtime verification is still local.

---

Last verified against: 2026-12-13 (working tree on `main`; `README.md`, `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `.prettierignore`, `.github/workflows/ci.yml`, `.env`, `apps/*/package.json`, `apps/backend/{Cargo.toml,package.json,src/main.rs,src/bin/seed.rs}`, `apps/admin/package.json`, `apps/admin/next.config.ts`, `apps/mobile/package.json`, `apps/mobile/app.json`).

Update trigger:

- An app, package, port, or major dependency changes.
- A feature area is added/removed from the completed-features table.
- The database or AI provider changes.
