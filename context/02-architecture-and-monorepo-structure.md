# 02 — Architecture & Monorepo Structure

## Monorepo Layout (exact)

```
wear-next/
├── apps/
│   ├── backend/                 # Rust API (Axum 0.8, port 4000, no global prefix)
│   │   ├── migrations/
│   │   │   └── 0001_baseline.sql     # SQLx baseline schema (idempotent)
│   │   ├── db/legacy-prisma/         # archived Nest/Prisma schema + seed (reference only)
│   │   ├── src/
│   │   │   ├── main.rs               # CORS, 50 MB body limit, listen :4000
│   │   │   ├── lib.rs                # crate module declarations
│   │   │   ├── config.rs             # env-backed Config
│   │   │   ├── state.rs              # AppState: Config, PgPool, reqwest client, limiter
│   │   │   ├── db.rs                 # PgPool connect + `sqlx::migrate!`
│   │   │   ├── error.rs              # AppError → Nest-style JSON envelope
│   │   │   ├── models/mod.rs         # SQLx row structs + serde
│   │   │   ├── rate_limit.rs         # per-IP/per-handler throttle middleware
│   │   │   ├── auth/                 # jwt.rs, password.rs, extractors.rs
│   │   │   ├── routes/               # root, users, wardrobe, calendar_events, ai, admin, admin_auth
│   │   │   └── bin/                  # migrate.rs, seed.rs, gen_bruno.rs
│   │   ├── Cargo.toml
│   │   └── package.json              # workspace scripts wrapping cargo
│   ├── admin/                        # Next.js 15 admin panel (port 3000)
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── layout.tsx        # root html/body + Providers
│   │   │   │   ├── providers.tsx     # AuthProvider
│   │   │   │   ├── globals.css       # imports @wear-next/ui/lib/main.css
│   │   │   │   ├── login/page.tsx    # sign in / register admin
│   │   │   │   └── (dashboard)/      # protected route group
│   │   │   │       ├── layout.tsx    # auth gate + AppShell
│   │   │   │       ├── page.tsx      # /
│   │   │   │       ├── users/page.tsx
│   │   │   │       ├── users/[id]/page.tsx
│   │   │   │       ├── wardrobe/page.tsx
│   │   │   │       ├── events/page.tsx
│   │   │   │       └── settings/page.tsx
│   │   │   ├── components/           # app-shell, page-header, pagination, stats-card
│   │   │   └── lib/                  # api.ts, auth.tsx, types.ts, format.ts
│   │   ├── next.config.ts            # transpilePackages + /admin/* rewrite
│   │   ├── tsconfig.json             # path aliases for @wear-next/ui + shared
│   │   ├── postcss.config.mjs
│   │   ├── eslint.config.mjs
│   │   └── package.json
│   └── mobile/                       # Expo / React Native consumer app
│       ├── app/                      # expo-router file routes
│       │   ├── _layout.tsx           # Stack: index/login/dashboard
│       │   ├── index.tsx             # splash + session redirect
│       │   ├── login.tsx             # welcome / login / register
│       │   └── dashboard.tsx         # tab host + all dashboard state
│       ├── api/axiosInstance.ts      # base URL + token/email interceptors
│       ├── components/
│       │   ├── BottomDrawer.tsx      # generic form drawer (819 lines)
│       │   ├── ConfirmationModal.tsx
│       │   ├── SharedIcons.tsx
│       │   ├── layout/Navbar.tsx     # bottom tab bar
│       │   └── tabs/                 # Home, Wardrobe, Calendar, AI, Settings
│       ├── assets/
│       ├── app.json                  # Expo config
│       ├── babel.config.js           # NativeWind + reanimated
│       ├── metro.config.js           # monorepo watchFolders + extraNodeModules
│       ├── tailwind.config.js        # NativeWind preset + brand tokens
│       ├── global.css
│       └── package.json
├── packages/
│   ├── shared/                       # @wear-next/shared
│   │   ├── src/
│   │   │   ├── index.ts              # barrel: exports auth schemas only
│   │   │   └── auth/auth.ts          # loginSchema, registerSchema (+ types)
│   │   ├── tests/                    # vitest: auth.spec.ts, sample.spec.ts
│   │   ├── vite.config.ts
│   │   ├── vitest.config.ts
│   │   └── package.json
│   ├── ui/                           # @wear-next/ui (web)
│   │   ├── lib/                      # SOURCE (not src/)
│   │   │   ├── index.ts              # barrel, imports ./main.css
│   │   │   ├── main.css              # Tailwind 4 + tokens + dark variant
│   │   │   ├── components/*.tsx      # 40+ components
│   │   │   ├── hooks/useMobile.ts
│   │   │   ├── assets/fonts, images
│   │   │   ├── types.ts
│   │   │   └── utils.ts              # cn()
│   │   ├── dist/                     # Vite build output (gitignored)
│   │   ├── vite.config.ts
│   │   ├── components.json           # shadcn config
│   │   ├── tsconfig.app.json
│   │   └── package.json
│   └── ui-native/                    # @wear-next/ui-native (mobile)
│       ├── src/
│       │   ├── index.ts
│       │   └── components/           # button, icon, label, switch
│       └── package.json
├── context/                          # this documentation
├── .env                              # DATABASE_URL / JWT_SECRET / PORT
├── .npmrc                            # onlyBuiltDependencies allow-list
├── .gitignore
├── package.json                      # root scripts + turbo/prettier/ts
├── pnpm-workspace.yaml               # apps/*, packages/*, allowBuilds
├── pnpm-lock.yaml
└── turbo.json
```

## Workspace Package Graph

```
apps/mobile ──► @wear-next/ui-native ──► (nativewind, expo/vector-icons)
      └──────► @wear-next/shared

apps/admin  ──► @wear-next/ui
      └──────► @wear-next/shared   (declared, not yet imported)

apps/backend ─► (no workspace package dependency)
```

| Consumer           | Depends on (workspace)                      | Actually imports                                                                            |
| ------------------ | ------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `mobile`           | `@wear-next/ui-native`, `@wear-next/shared` | `ui-native` (`Button`, `Switch`, `Input`, etc.); `shared` (`loginSchema`, `registerSchema`) |
| `@wear-next/admin` | `@wear-next/ui`, `@wear-next/shared`        | `ui` only (no `shared` import yet)                                                          |
| `backend`          | none                                        | none (Rust crate; no TS workspace imports)                                                  |

> Dependency declarations are broader than actual usage. Do not claim shared is wired into the backend/admin until an import is added.

## Turbo Pipeline (`turbo.json`)

```json
{
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "inputs": ["$TURBO_DEFAULT$", ".env"],
      "outputs": [".next/**", "!.next/cache/**", "dist/**"]
    },
    "lint": { "dependsOn": ["^lint"] },
    "check-types": { "dependsOn": ["^check-types", "^build"] },
    "dev": { "cache": false, "persistent": true }
  }
}
```

- **build**, **lint**, **check-types**, and **dev** are Turbo tasks.
- Tests are **not** wired into Turbo.
- `check-types` runs per workspace and depends on dependency builds (`^build`).
- `format:check` runs at the root only (Prettier, not Turbo).

## Backend Layer Map

| Layer        | Files                                                            | Responsibility                                                                                 |
| ------------ | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Bootstrap    | `main.rs`                                                        | Build Axum app, CORS (mirror origin + credentials), 50 MB body limit, listen on `0.0.0.0:PORT` |
| Router       | `routes/mod.rs`                                                  | Merge route groups, attach fallback and `rate_limit::throttle` middleware, install `AppState`  |
| State        | `state.rs`                                                       | `AppState { Arc<Config>, PgPool, reqwest::Client, Arc<RateLimiter> }`                          |
| Feature      | `routes/{users,wardrobe,calendar_events,ai,admin,admin_auth}.rs` | Axum handlers with inline SQLx queries per domain                                              |
| Data         | `db.rs`, `models/mod.rs`, `migrations/`                          | `PgPool` connect, SQLx `FromRow` structs, SQL migration files                                  |
| Auth         | `auth/{jwt,password,extractors}.rs`                              | HS256 JWT sign/verify, bcrypt, `AuthUser`/`AdminContext` extractors                            |
| Errors       | `error.rs`                                                       | `AppError` → `{ statusCode, message, error? }` JSON                                            |
| Docs/Swagger | `bruno.rs`, `bin/gen_bruno.rs`                                   | Bruno API collection generation (`bruno:generate` / `bruno:check`) — no Swagger UI             |

### Route group wiring

| Group      | Source                      | Routes                             |
| ---------- | --------------------------- | ---------------------------------- |
| Root       | `routes/root.rs`            | `GET /`                            |
| Users      | `routes/users.rs`           | `/users/...` (public)              |
| Wardrobe   | `routes/wardrobe.rs`        | `/wardrobe...` (`AuthUser`)        |
| Calendar   | `routes/calendar_events.rs` | `/calendar-events...` (`AuthUser`) |
| AI         | `routes/ai.rs`              | `/ai/...` (`AuthUser`)             |
| Admin auth | `routes/admin_auth.rs`      | `/admin/auth/...` (public)         |
| Admin      | `routes/admin.rs`           | `/admin/...` (`AdminContext`)      |

`routes/mod.rs` merges every `Router`, adds a JSON 404 fallback, and applies the throttling middleware. Authentication is provided by extractors implementing `FromRequestParts<AppState>` (`AuthUser`, `AdminContext`).

## Admin App Layers (Next.js App Router)

```
src/app/
├── layout.tsx                 server component: <html><body><Providers>
├── providers.tsx              "use client" → AuthProvider
├── globals.css                @import "@wear-next/ui/lib/main.css"; @source directives
├── login/page.tsx             client page: sign in / create admin
└── (dashboard)/
    ├── layout.tsx             client guard: ready + isAuthenticated → AppShell
    ├── page.tsx               dashboard stats + recent lists
    ├── users/page.tsx         search + paginated table
    ├── users/[id]/page.tsx    detail: wardrobe, events, devices
    ├── wardrobe/page.tsx      aggregate stats + paginated table
    ├── events/page.tsx        aggregate stats + paginated table
    └── settings/page.tsx      appearance / role / danger zone
```

| Concern      | Location                                                                                              |
| ------------ | ----------------------------------------------------------------------------------------------------- |
| Session      | `src/lib/auth.tsx` — React context + `localStorage["admin_session"]`                                  |
| API          | `src/lib/api.ts` — typed `fetch` wrapper, `ApiError`                                                  |
| Domain types | `src/lib/types.ts`                                                                                    |
| Formatting   | `src/lib/format.ts`                                                                                   |
| Shell        | `src/components/app-shell.tsx` — sidebar + header + logout popup                                      |
| Reusables    | `page-header.tsx`, `pagination.tsx` (also `EmptyState`, `TableLoader`, `ErrorNote`), `stats-card.tsx` |

## Mobile App Layers (Expo Router)

```
app/
├── _layout.tsx      Stack navigator, imports ../global.css
├── index.tsx        fake splash (progress bar) → session check → /dashboard or /login
├── login.tsx        three-step UI: welcome → login | register
└── dashboard.tsx    ~973 lines: owns almost all state and passes props to tabs
components/
├── layout/Navbar.tsx          bottom navigation (home/wardrobe/calendar/ai/settings)
├── tabs/Home.tsx              greeting, weather, outfit card, agenda
├── tabs/Wardrobe.tsx          search/filter grid, categories, item cards
├── tabs/Calendar.tsx          month + day views, event list, add/edit trigger
├── tabs/AI.tsx                chat UI, quick prompts, history, clear modal
├── tabs/Settings.tsx          profile, toggles, delete-account modal
├── BottomDrawer.tsx           generic slide-up form (text/email/phone/dropdown/image/time)
├── ConfirmationModal.tsx
└── SharedIcons.tsx
```

`dashboard.tsx` is the orchestrator: it hydrates the session, fetches wardrobe/events, computes weather, holds add/edit drawers, and renders the active tab. Tab components are presentational + some local fetch (Wardrobe) or chat state (AI).

## Package Entrypoints & Resolution

| Package                | Entrypoint                                                                                                  | Build                             | Consumed as                                                              |
| ---------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------ |
| `@wear-next/shared`    | `src/index.ts` (main/module/types/exports)                                                                  | `vite build` → `dist/`            | Source directly (TS path aliases + Next `transpilePackages`)             |
| `@wear-next/ui`        | `lib/index.ts` (main/module/types); `exports.import` → `dist/ui.js`, `exports.development` → `lib/index.ts` | `vite build` (ESM) → `dist/ui.js` | Admin aliases TS to `lib/index.ts`; CSS via `@wear-next/ui/lib/main.css` |
| `@wear-next/ui-native` | `src/index.ts`                                                                                              | none (source)                     | Mobile TS path alias + Metro `watchFolders`                              |

### Where aliases are declared

| File                            | Alias                                                                                                                             |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `apps/admin/tsconfig.json`      | `@/*` → `./src/*`; `@wear-next/ui` → `../../packages/ui/lib/index.ts`; `@wear-next/shared` → `../../packages/shared/src/index.ts` |
| `apps/mobile/tsconfig.json`     | `@/*`, `@wear-next/ui-native`, `@wear-next/shared` → package `src`                                                                |
| `packages/ui/tsconfig.app.json` | `@/*` → `./lib/*` (internal, mostly relative imports used)                                                                        |

## API Proxy & Runtime Topology

```
Browser (admin :3000)
   │  fetch("/admin/...")
   ▼
Next.js rewrite (/admin/:path*)
   │  BACKEND_URL ?? http://localhost:4000
   ▼
Axum backend (:4000)  /admin/...
```

- If `NEXT_PUBLIC_API_URL` is set, `api.ts` prefixes every request with it and the browser calls that origin **directly** (no rewrite).
- The mobile app builds its backend URL from Expo `hostUri`: `http://<dev-machine-ip>:4000`, falling back to `http://localhost:4000` — so a physical device reaches the LAN host automatically.
- CORS is `origin: true` with credentials, so direct cross-origin calls are permitted.

## State Ownership (important for changes)

| State                        | Owner                                                                      |
| ---------------------------- | -------------------------------------------------------------------------- |
| Admin session + dark mode    | `apps/admin/src/lib/auth.tsx` (+ `localStorage`)                           |
| Admin list/search/page state | Each admin page (local `useState` + debounced search)                      |
| Mobile user session/profile  | `apps/mobile/app/dashboard.tsx` (+ `AsyncStorage["userSession"]`)          |
| Mobile wardrobe/events cache | `dashboard.tsx` state; Wardrobe tab re-fetches on `refreshTrigger`         |
| AI chat history              | `apps/mobile/components/tabs/AI.tsx` + `AsyncStorage["ai_chat_history"]`   |
| Weather + AI blurb           | `dashboard.tsx` + `AsyncStorage["dashboard_data_cache"]` (hourly)          |
| Theme (mobile)               | `darkMode` state → NativeWind `setColorScheme`; inline colors in dashboard |
| Theme (web)                  | `.dark` class on `<html>`, toggled by auth provider                        |

## Build/Test Boundaries

- Backend compiles with `cargo build` (`corepack pnpm backend:build` → `apps/backend/target/`).
- Admin uses `next build`; it **ignores ESLint and type errors during build** (`next.config.ts`), so run `check-types`/`lint` explicitly.
- UI/shared build with Vite; their `dist/` output is gitignored.
- Mobile has no build script — Expo/Metro compiles on demand.
- Rust tests run with `corepack pnpm backend:test` (`cargo test`).

---

Last verified against: 2026-12-13 (working tree on `main`; `pnpm-workspace.yaml`, `turbo.json`, `apps/backend/{Cargo.toml,src/**,migrations/0001_baseline.sql}`, `apps/admin/{next.config.ts,tsconfig.json,src/**}`, `apps/mobile/{app.json,metro.config.js,tsconfig.json,tailwind.config.js,src tree}`, `packages/*/package.json` and package entrypoints).

Update trigger:

- A directory/module/page/package is added, moved, or removed.
- `turbo.json`, `pnpm-workspace.yaml`, or any package entrypoint/alias changes.
- The API proxy or runtime topology changes.
