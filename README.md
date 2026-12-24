# WearNext

AI-powered personal wardrobe manager. Users photograph their clothes, get automatic tags, and receive outfit suggestions from an AI stylist that understands their wardrobe, the weather, and their calendar.

This repository is a **Turborepo + pnpm monorepo** for the JavaScript/TypeScript
apps and packages, plus a **Rust API** in `apps/backend`.

## What's inside

| Path                 | Package                | Stack                                       | Description                           |
| -------------------- | ---------------------- | ------------------------------------------- | ------------------------------------- |
| `apps/mobile`        | `mobile`               | Expo 54, React Native 0.81, NativeWind 4    | Consumer app (wardrobe, AI, calendar) |
| `apps/admin`         | `@wear-next/admin`     | Next.js 15 App Router, React 19, Tailwind 4 | Staff/admin dashboard                 |
| `apps/backend`       | `backend`              | Rust, Axum, Tokio, SQLx, PostgreSQL, OpenAI | REST API for both clients             |
| `packages/shared`    | `@wear-next/shared`    | TypeScript, Zod, Vitest                     | Shared auth schemas                   |
| `packages/ui`        | `@wear-next/ui`        | React, Radix UI, Tailwind 4, Vite           | Web component library                 |
| `packages/ui-native` | `@wear-next/ui-native` | React Native, NativeWind                    | Mobile component library              |

## Requirements

- **Node.js** `>=22.13`
- **pnpm** `11.13.0` via Corepack (`corepack pnpm ...`)
- **Rust** stable toolchain (`cargo`, `rustfmt`, `clippy`)
- **PostgreSQL** running locally
- **OpenAI API key** (optional in development)

## Getting started

```bash
# From the repository root
corepack pnpm install

# API environment and database
cp apps/backend/.env.example apps/backend/.env   # then edit values
cargo run --manifest-path apps/backend/Cargo.toml --bin migrate
cargo run --manifest-path apps/backend/Cargo.toml --bin seed

# Start the admin panel, mobile app, and API
corepack pnpm dev
```

Open:

| Service      | URL                            |
| ------------ | ------------------------------ |
| Admin panel  | http://localhost:3000          |
| Backend API  | http://localhost:4000          |
| Expo / Metro | http://localhost:8081          |
| PostgreSQL   | `localhost:5433` (root `.env`) |

The seeded admin is `admin@wearnext.com` / `admin123456` unless `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set.

## Environment

Create `apps/backend/.env` (see `.env.example`):

```dotenv
DATABASE_URL="postgresql://<user>:<password>@localhost:5433/wearnext?schema=public"
JWT_SECRET="<long random string>"
PORT=4000
OPENAI_API_KEY="<optional>"
```

`OPENAI_API_KEY` enables real AI responses; without it the AI endpoints use the
documented fallback behavior.

## Scripts

Run from the repository root:

| Script                         | Description                            |
| ------------------------------ | -------------------------------------- |
| `corepack pnpm dev`            | Start all apps, including the Rust API |
| `corepack pnpm build`          | Build all apps (JS/TS + Rust release)  |
| `corepack pnpm lint`           | Lint all workspaces (incl. `clippy`)   |
| `corepack pnpm check-types`    | Type-check all workspaces              |
| `corepack pnpm format`         | Format TS/TSX/MD/JS/JSON with Prettier |
| `corepack pnpm format:check`   | Verify formatting without writing      |
| `corepack pnpm format:rust`    | Format Rust with `cargo fmt`           |
| `corepack pnpm backend:dev`    | Run only the Rust API in development   |
| `corepack pnpm backend:build`  | Build the optimized Rust binary        |
| `corepack pnpm backend:test`   | Run the Rust test suite                |
| `corepack pnpm backend:lint`   | Run `cargo fmt --check` + `clippy`     |
| `corepack pnpm db:migrate`     | Apply database migrations              |
| `corepack pnpm db:seed`        | Create the default admin account       |
| `corepack pnpm bruno:generate` | Regenerate the Bruno API collection    |
| `corepack pnpm bruno:check`    | Verify the Bruno collection is current |

Run a single JS/TS workspace with `corepack pnpm --filter <name> <script>`, for example:

```bash
corepack pnpm --filter @wear-next/admin dev
corepack pnpm --filter mobile dev
```

## Repository layout

```text
wear-next/
├── apps/
│   ├── admin/       # Next.js staff dashboard
│   ├── backend/# Rust (Axum) API + SQL migrations
│   └── mobile/      # Expo consumer app
├── packages/
│   ├── shared/      # Zod schemas
│   ├── ui/          # Web React components
│   └── ui-native/   # React Native components
├── context/         # Detailed project documentation
└── .github/workflows/ci.yml
```

## Documentation

In-depth notes — architecture, database schema, API routes, UI system, and extension guides — live in [`context/`](./context/README.md). Start with [`context/01-project-overview.md`](./context/01-project-overview.md).

## CI

GitHub Actions runs lint, type checks, build, format checks, and the Rust
API's `cargo fmt`/`clippy`/tests on pushes and pull requests to `main` and
`develop`. See [`.github/workflows/ci.yml`](./.github/workflows/ci.yml).
