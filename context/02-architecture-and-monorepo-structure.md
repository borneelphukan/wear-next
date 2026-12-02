# 02 — Architecture & Monorepo Structure

## Monorepo Layout (exact)

```
wear-next/
├── apps/
│   ├── backend/                      # NestJS 11 API (port 4000, no global prefix)
│   │   ├── prisma/
│   │   │   ├── schema.prisma         # PostgreSQL models (no migrations/ dir)
│   │   │   └── seed.ts               # creates default CEO admin
│   │   ├── src/
│   │   │   ├── main.ts               # CORS, 50 MB body limit, listen :4000
│   │   │   ├── app.module.ts         # Config, Throttler, feature modules, global guard
│   │   │   ├── app.controller.ts     # GET /  → welcome string
│   │   │   ├── app.service.ts
│   │   │   ├── admin/                # admin auth + admin CRUD
│   │   │   │   ├── admin-auth.controller.ts
│   │   │   │   ├── admin.controller.ts
│   │   │   │   ├── admin.guard.ts
│   │   │   │   ├── admin.module.ts
│   │   │   │   └── admin.service.ts
│   │   │   ├── ai/                   # OpenAI chat + apparel vision
│   │   │   ├── auth/auth.guard.ts    # user JWT guard
│   │   │   ├── calendar-events/      # CRUD, guarded
│   │   │   ├── prisma/               # @Global PrismaService + module
│   │   │   ├── users/                # register/login/profile/preferences
│   │   │   └── wardrobe/             # CRUD, guarded
│   │   ├── nest-cli.json
│   │   ├── prisma.config.ts
│   │   ├── tsconfig.json
│   │   └── package.json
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

apps/backend ─► @wear-next/shared  (declared, not imported)
```

| Consumer           | Depends on (workspace)                      | Actually imports                                                                            |
| ------------------ | ------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `mobile`           | `@wear-next/ui-native`, `@wear-next/shared` | `ui-native` (`Button`, `Switch`, `Input`, etc.); `shared` (`loginSchema`, `registerSchema`) |
| `@wear-next/admin` | `@wear-next/ui`, `@wear-next/shared`        | `ui` only (no `shared` import yet)                                                          |
| `backend`          | `@wear-next/shared`                         | none (`zod` directly, but no schemas)                                                       |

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

| Layer        | Files                                                         | Responsibility                                                                                                                       |
| ------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Bootstrap    | `main.ts`                                                     | Create Nest app, CORS (`origin: true`, credentials), 50 MB JSON/urlencoded, listen on `0.0.0.0:PORT`                                 |
| Root module  | `app.module.ts`                                               | `ConfigModule.forRoot({isGlobal})`, `ThrottlerModule.forRoot([{ttl:60000,limit:10}])`, feature modules, `APP_GUARD = ThrottlerGuard` |
| Feature      | `users`, `wardrobe`, `calendar-events`, `ai`, `admin`, `auth` | Controller + service per domain                                                                                                      |
| Data         | `prisma/`                                                     | `@Global()` `PrismaService extends PrismaClient` with `pg.Pool` + `PrismaPg` adapter                                                 |
| Guards       | `auth/auth.guard.ts`, `admin/admin.guard.ts`                  | User JWT validation + admin existence/role checks                                                                                    |
| Docs/Swagger | —                                                             | Not configured                                                                                                                       |

### Module wiring

| Module                 | Imports                                                    | Providers / controllers                                                |
| ---------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------- |
| `PrismaModule`         | —                                                          | `PrismaService` (global)                                               |
| `UsersModule`          | `JwtModule.register({ global: true, expiresIn: '3650d' })` | `UsersController`, `UsersService` (exported)                           |
| `WardrobeModule`       | `PrismaModule`, `JwtModule.register({ global: true })`     | `WardrobeController`, `WardrobeService`                                |
| `CalendarEventsModule` | `PrismaModule`                                             | `CalendarEventsController`, `CalendarEventsService`                    |
| `AiModule`             | `PrismaModule`, `JwtModule.register({ global: true })`     | `AiController`, `AiService`                                            |
| `AdminModule`          | `PrismaModule`                                             | `AdminController`, `AdminAuthController`, `AdminService`, `AdminGuard` |

`JwtModule` is global via `UsersModule`, so other modules can inject `JwtService` without importing it (this is why `AdminAuthController` and `AuthGuard` work in `AdminModule`).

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
| `apps/backend/tsconfig.json`    | `@/*` → `src/*`; `@wear-next/shared` → `../../packages/shared/src`                                                                |
| `packages/ui/tsconfig.app.json` | `@/*` → `./lib/*` (internal, mostly relative imports used)                                                                        |

## API Proxy & Runtime Topology

```
Browser (admin :3000)
   │  fetch("/admin/...")
   ▼
Next.js rewrite (/admin/:path*)
   │  BACKEND_URL ?? http://localhost:4000
   ▼
NestJS (:4000)  /admin/...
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

- Backend compiles with `nest build` (CommonJS, `dist/`).
- Admin uses `next build`; it **ignores ESLint and type errors during build** (`next.config.ts`), so run `check-types`/`lint` explicitly.
- UI/shared build with Vite; their `dist/` output is gitignored.
- Mobile has no build script — Expo/Metro compiles on demand.

---

Last verified against: 2026-12-02 (working tree on `main`; `pnpm-workspace.yaml`, `turbo.json`, `apps/backend/{nest-cli.json,tsconfig.json,src/**}`, `apps/admin/{next.config.ts,tsconfig.json,src/**}`, `apps/mobile/{app.json,metro.config.js,tsconfig.json,tailwind.config.js,src tree}`, `packages/*/package.json` and package entrypoints).

Update trigger:

- A directory/module/page/package is added, moved, or removed.
- `turbo.json`, `pnpm-workspace.yaml`, or any package entrypoint/alias changes.
- The API proxy or runtime topology changes.
