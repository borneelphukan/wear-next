# WearNext — AI Context Documentation

This folder contains dense, table-driven context files so an AI agent (or new developer) can understand the **wear-next** monorepo with minimal token usage and minimal raw-source reading. Every statement below comes from direct inspection of the repository.

wear-next is a **Turborepo + pnpm monorepo** with three apps and three shared packages:

- `apps/mobile` — Expo / React Native consumer app (AI stylist, wardrobe, calendar).
- `apps/admin` — Next.js 15 App Router admin panel.
- `apps/backend` — Rust + Axum 0.8 + SQLx 0.9 + PostgreSQL API.
- `packages/shared` — Zod auth schemas (`@wear-next/shared`).
- `packages/ui` — React web component library (`@wear-next/ui`, Radix + Tailwind 4).
- `packages/ui-native` — React Native components used by mobile (`@wear-next/ui-native`, NativeWind).

> ⚠️ Do **not** describe features that do not exist here: no website app, no Redis, no payments/marketplace, no CRM, no farm modules, no Docker. CI exists in `.github/workflows/ci.yml`. `packages/shared` contains only the auth schemas.

## Index — All Docs

| #   | File                                                                             | Contents                                                                                                                                                          | When to Read                                                   |
| --- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| 01  | [Project Overview](./01-project-overview.md)                                     | What WearNext is, apps, completed features, tech stack, ports, quickstart, repo root files, non-goals                                                             | **Always start here**                                          |
| 02  | [Architecture & Monorepo Structure](./02-architecture-and-monorepo-structure.md) | Exact monorepo tree, package graph, Turbo tasks, backend layers, admin App Router, mobile Expo Router, package entrypoints, API proxy, dependency boundaries      | When navigating code or understanding how packages/apps relate |
| 03  | [Database Schema](./03-database-schema.md)                                       | SQLx-managed tables (`admins`, `users`, `activity_logs`, `devices`, `wardrobes`, `calendar_events`), enum, relationships, indexes, cascade rules, migration state | When working with data models or queries                       |
| 04  | [Backend API](./04-backend-api.md)                                               | Axum router map, every route, auth extractors, throttling, request/response shapes, validation reality                                                            | When building or modifying backend endpoints                   |
| 05  | [Admin Web App](./05-admin-web-app.md)                                           | Next.js App Router structure, routes, auth provider, API client, app shell, role-based UI, styling                                                                | When building or modifying the admin panel                     |
| 06  | [Mobile App](./06-mobile-app.md)                                                 | Expo Router screens, dashboard tabs, wardrobe/calendar/AI/settings flows, weather + caching, storage keys, axios client                                           | When building or modifying the mobile app                      |
| 07  | [Shared Packages](./07-shared-packages.md)                                       | `@wear-next/shared`, `@wear-next/ui`, `@wear-next/ui-native`: layouts, exports, component inventory, consumption, how to add components                           | When using or extending shared code                            |
| 08  | [Auth & Security](./08-auth-and-security.md)                                     | User JWT auth, admin JWT auth, guards, roles/CEO rules, bcrypt, throttling, client storage, security caveats                                                      | When working on authentication or permissions                  |
| 09  | [AI Stylist](./09-ai-stylist.md)                                                 | OpenAI chat + apparel vision, wardrobe context, weather context, JSON response contract, mobile AI tab and auto-tagging                                           | When working on AI features                                    |
| 10  | [UI Design System](./10-ui-design-system.md)                                     | Tailwind 4 tokens, CSS variables, dark mode, component patterns, web component inventory, NativeWind tokens                                                       | When choosing or extending UI components                       |
| 11  | [Development Workflows](./11-development-workflows.md)                           | Install, env vars, database setup/seed, run commands, ports, scripts, troubleshooting                                                                             | When running the project day-to-day                            |
| 12  | [Testing & Quality](./12-testing-and-quality.md)                                 | Actual scripts per package, shared Vitest suite, agent verification workflow, live API smoke pattern, known gaps                                                  | Before declaring a change complete                             |
| 13  | [Feature Extension Guide](./13-feature-extension-guide.md)                       | End-to-end recipes for backend resources, admin pages, mobile screens, shared schemas, and UI components                                                          | When adding a new feature                                      |
| 14  | [Updating the Context](./14-updating-the-context.md)                             | Mandatory process to keep these docs accurate as code changes                                                                                                     | After any schema/route/UI/feature change                       |

## Usage Guide

### Quick Orientation

Read [01-project-overview.md](./01-project-overview.md) for what exists, what does not, and how to run it.

### Code Navigation

Read [02-architecture-and-monorepo-structure.md](./02-architecture-and-monorepo-structure.md) for exact file locations, package imports, and proxy setup.

### Feature Work

1. Confirm scope in [01](./01-project-overview.md).
2. Data changes → [03-database-schema.md](./03-database-schema.md).
3. API changes → [04-backend-api.md](./04-backend-api.md).
4. Admin UI → [05](./05-admin-web-app.md) and [10](./10-ui-design-system.md).
5. Mobile UI → [06](./06-mobile-app.md) and [07](./07-shared-packages.md).
6. AI changes → [09](./09-ai-stylist.md).
7. Follow [13-feature-extension-guide.md](./13-feature-extension-guide.md).
8. Verify with [12](./12-testing-and-quality.md), then update docs per [14](./14-updating-the-context.md).

### Auth / Security

Read [08-auth-and-security.md](./08-auth-and-security.md) — user auth and the separate admin auth are easy to confuse.

### Running the Project

Read [11-development-workflows.md](./11-development-workflows.md) — install, Postgres, env files, seeds, ports, and known cache/port issues.

## Design Principles

- **Minimize tokens**: tables and short code blocks, not prose.
- **Maximize comprehension**: complete coverage per topic area.
- **Enable fast lookup**: consistent headings, an index, and cross-references.
- **Stay accurate**: written from the actual repo; nothing invented.
- **Reduce raw-source reads**: after reading these, an agent should rarely need to open source files for orientation.
- **Two-clients reality**: mobile is the consumer product; admin is staff-only. Never describe the admin as the user-facing app.

---

Last verified against: 2026-12-13 (working tree on `main`; `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `apps/*/package.json`, `packages/*/package.json`, `apps/backend/{Cargo.toml,src/**,migrations/0001_baseline.sql}`, full source tree).

Update trigger:

- A numbered doc (01–14) is added, renamed, or removed → update this index table.
- The repo's purpose or scope changes materially → revisit row descriptions.
- A new app or package is added → update the summary above and [02](./02-architecture-and-monorepo-structure.md).
