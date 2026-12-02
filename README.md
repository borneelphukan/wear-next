# WearNext

AI-powered personal wardrobe manager. Users photograph their clothes, get automatic tags, and receive outfit suggestions from an AI stylist that understands their wardrobe, the weather, and their calendar.

This repository is a **Turborepo + pnpm monorepo** containing the consumer mobile app, the staff admin panel, the API, and shared packages.

## What's inside

| Path                 | Package                | Stack                                       | Description                           |
| -------------------- | ---------------------- | ------------------------------------------- | ------------------------------------- |
| `apps/mobile`        | `mobile`               | Expo 54, React Native 0.81, NativeWind 4    | Consumer app (wardrobe, AI, calendar) |
| `apps/admin`         | `@wear-next/admin`     | Next.js 15 App Router, React 19, Tailwind 4 | Staff/admin dashboard                 |
| `apps/backend`       | `backend`              | NestJS 11, Prisma 7, PostgreSQL, OpenAI     | REST API for both clients             |
| `packages/shared`    | `@wear-next/shared`    | TypeScript, Zod, Vitest                     | Shared auth schemas                   |
| `packages/ui`        | `@wear-next/ui`        | React, Radix UI, Tailwind 4, Vite           | Web component library                 |
| `packages/ui-native` | `@wear-next/ui-native` | React Native, NativeWind                    | Mobile component library              |

## Requirements

- **Node.js** `>=22.13`
- **pnpm** `11.13.0` via Corepack (`corepack pnpm ...`)
- **PostgreSQL** running locally
- **OpenAI API key** (optional in development)

## Getting started

```bash
# From the repository root
corepack pnpm install          # also runs `prisma generate`

# Create .env (see below), then apply the database schema
corepack pnpm --filter backend exec prisma db push

# Optional: create the default admin account
corepack pnpm --filter backend seed

# Start everything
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

Create a root `.env`:

```dotenv
DATABASE_URL="postgresql://<user>:<password>@localhost:5433/wearnext?schema=public"
JWT_SECRET="<long random string>"
PORT=4000
```

Put `OPENAI_API_KEY` in `apps/backend/.env` to enable real AI responses.

## Scripts

Run from the repository root:

| Script                       | Description                            |
| ---------------------------- | -------------------------------------- |
| `corepack pnpm dev`          | Start all apps and package watchers    |
| `corepack pnpm build`        | Build all buildable packages and apps  |
| `corepack pnpm lint`         | Lint every workspace                   |
| `corepack pnpm check-types`  | Type-check every workspace             |
| `corepack pnpm format`       | Format TS/TSX/MD/JS/JSON with Prettier |
| `corepack pnpm format:check` | Verify formatting without writing      |

Run a single workspace with `corepack pnpm --filter <name> <script>`, for example:

```bash
corepack pnpm --filter backend dev
corepack pnpm --filter @wear-next/admin dev
corepack pnpm --filter mobile dev
```

## Repository layout

```text
wear-next/
├── apps/
│   ├── admin/       # Next.js staff dashboard
│   ├── backend/     # NestJS + Prisma API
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

GitHub Actions runs lint, type checks, build, and format checks on pushes and pull requests to `main` and `develop`. See [`.github/workflows/ci.yml`](./.github/workflows/ci.yml).
