# 03 — Database Schema

Source of truth: `apps/backend/migrations/0001_baseline.sql`. Provider: **PostgreSQL**. The database is accessed through **SQLx 0.9** (`PgPool`) and migrated with `sqlx::migrate!("./migrations")` (run by `src/bin/migrate.rs`).

> ✅ A committed SQLx migration exists: `apps/backend/migrations/0001_baseline.sql` (idempotent baseline mirrored from the retired Nest/Prisma schema). The old `schema.prisma` and `seed.ts` are archived at `apps/backend/db/legacy-prisma/` for reference only — nothing there is compiled or run.

## Enum

```sql
CREATE TYPE "AdminRole" AS ENUM ('CEO', 'PROJECT_MANAGER', 'SALES', 'HR');
```

Stored as a PostgreSQL enum. Default for a new `admins` row is `CEO` at the schema level, but `routes/admin_auth.rs` sets the role explicitly (first admin = `CEO`, all later = `PROJECT_MANAGER`). Rust mirrors it as `AdminRole` in `src/models/mod.rs` (`sqlx::Type`, `SCREAMING_SNAKE_CASE`).

## Models Overview

| Rust struct     | Table             | Purpose                                      | Primary key             |
| --------------- | ----------------- | -------------------------------------------- | ----------------------- |
| `Admin`         | `admins`          | Staff accounts for the admin panel           | `id SERIAL PRIMARY KEY` |
| `User`          | `users`           | Consumer accounts                            | `id SERIAL PRIMARY KEY` |
| `ActivityLog`   | `activity_logs`   | One row per user per day (no relation wired) | `id SERIAL PRIMARY KEY` |
| `Device`        | `devices`         | Paired wearable device per user              | `id SERIAL PRIMARY KEY` |
| `Wardrobe`      | `wardrobes`       | Clothing items                               | `id SERIAL PRIMARY KEY` |
| `CalendarEvent` | `calendar_events` | Outfit/calendar events per user              | `id SERIAL PRIMARY KEY` |

All primary keys are auto-incrementing integers (not UUIDs). All tables include `createdAt`/`updatedAt` except `wardrobes` (only `date_added`) and `activity_logs` (both `date` and `createdAt`). Row structs live in `src/models/mod.rs` and derive `sqlx::FromRow` + `serde`.

`createdAt`/`updatedAt`/`date`/`date_added` are `TIMESTAMP(3)` (without time zone). `src/models/mod.rs` serializes them as ISO-8601 UTC strings with millisecond precision and a trailing `Z`, matching the previous backend's JSON output.

## `Admin` — `admins`

| Column      | Type           | Constraints / default                | Notes                      |
| ----------- | -------------- | ------------------------------------ | -------------------------- |
| `id`        | `SERIAL`       | `PRIMARY KEY`                        | JWT `sub`                  |
| `email`     | `TEXT`         | `NOT NULL`, unique index             | Login identifier           |
| `password`  | `TEXT`         | `NOT NULL`                           | bcrypt hash (cost 10)      |
| `firstName` | `TEXT`         | `NOT NULL`                           | Required                   |
| `lastName`  | `TEXT`         | `NOT NULL`                           | Required                   |
| `role`      | `"AdminRole"`  | `NOT NULL DEFAULT 'CEO'`             | Set explicitly on register |
| `darkMode`  | `BOOLEAN`      | `NOT NULL DEFAULT false`             | Persisted preference       |
| `createdAt` | `TIMESTAMP(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` |                            |
| `updatedAt` | `TIMESTAMP(3)` | `NOT NULL`                           |                            |

No relations. Managed only by `routes/admin_auth.rs` / `routes/admin.rs`.

**Admin invariants enforced in code, not the DB:**

- Only one `CEO` may exist when changing roles (`update_settings`).
- The last `CEO` cannot delete their own account (`delete_account`).
- Only `CEO` may delete users / wardrobe items / events (`ensure_ceo`).

## `User` — `users`

| Column       | Type           | Constraints / default                | Notes                           |
| ------------ | -------------- | ------------------------------------ | ------------------------------- |
| `id`         | `SERIAL`       | `PRIMARY KEY`                        | JWT `sub`                       |
| `email`      | `TEXT`         | `NOT NULL`, unique index             | Login identifier                |
| `password`   | `TEXT`         | `NOT NULL`                           | bcrypt hash (cost 10)           |
| `firstName`  | `TEXT`         | `NOT NULL`                           | Empty string allowed by handler |
| `lastName`   | `TEXT`         | `NOT NULL`                           | Empty string allowed by handler |
| `phone`      | `TEXT`         | nullable                             | Optional                        |
| `useCelsius` | `BOOLEAN`      | `NOT NULL DEFAULT true`              | Temperature preference          |
| `darkMode`   | `BOOLEAN`      | `NOT NULL DEFAULT false`             | Theme preference                |
| `createdAt`  | `TIMESTAMP(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | Used for “joined” sorting       |
| `updatedAt`  | `TIMESTAMP(3)` | `NOT NULL`                           |                                 |

Relations (all one-to-many, cascade delete):

| Relation       | Child table       | FK                         |
| -------------- | ----------------- | -------------------------- |
| devices        | `devices`         | `devices."userId"`         |
| wardrobes      | `wardrobes`       | `wardrobes."userId"`       |
| calendarEvents | `calendar_events` | `calendar_events."userId"` |

`password` is omitted from client responses by mapping rows to `UserPublic` / `AdminPublic` in `src/models/mod.rs` (the `password` field never gets serialized).

## `ActivityLog` — `activity_logs`

| Column      | Type           | Constraints / default                |
| ----------- | -------------- | ------------------------------------ |
| `id`        | `SERIAL`       | `PRIMARY KEY`                        |
| `userId`    | `INTEGER`      | `NOT NULL`                           |
| `date`      | `TIMESTAMP(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` |
| `createdAt` | `TIMESTAMP(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` |
| `updatedAt` | `TIMESTAMP(3)` | `NOT NULL`                           |

Constraints: unique index `activity_logs_userId_date_key` on `("userId", date)`.

> **No relation** to `users` is declared, and no backend code currently reads or writes this table. It is a dormant analytics placeholder.

## `Device` — `devices`

| Column            | Type           | Constraints / default                |
| ----------------- | -------------- | ------------------------------------ |
| `id`              | `SERIAL`       | `PRIMARY KEY`                        |
| `userId`          | `INTEGER`      | `NOT NULL`                           |
| `name`            | `TEXT`         | `NOT NULL`                           |
| `macAddress`      | `TEXT`         | `NOT NULL` (not unique)              |
| `batteryLevel`    | `INTEGER`      | nullable                             |
| `firmwareVersion` | `TEXT`         | `NOT NULL`                           |
| `pairedAt`        | `TIMESTAMP(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` |
| `updatedAt`       | `TIMESTAMP(3)` | `NOT NULL`                           |

Foreign key: `devices_userId_fkey` → `users(id)` `ON DELETE CASCADE ON UPDATE CASCADE`.

There is no device CRUD endpoint; admin user detail reads devices, mobile does not use them yet.

## `Wardrobe` — `wardrobes`

| Column         | Type           | Constraints / default                | Allowed values (enforced only by UI/AI prompts)            |
| -------------- | -------------- | ------------------------------------ | ---------------------------------------------------------- |
| `id`           | `SERIAL`       | `PRIMARY KEY`                        |                                                            |
| `userId`       | `INTEGER`      | `NOT NULL`                           |                                                            |
| `apparel_name` | `TEXT`         | `NOT NULL`                           | free text                                                  |
| `photo`        | `TEXT`         | nullable                             | local URI / URL / base64 data URI                          |
| `type`         | `TEXT`         | `NOT NULL`                           | Tops, Bottoms, Outerwear, Ethnic, Footwear, Accessories    |
| `material`     | `TEXT`         | `NOT NULL`                           | Cotton, Wool, Polyester, Denim, Leather, Silk, Linen       |
| `color`        | `TEXT`         | `NOT NULL`                           | Black, White, Red, Blue, Green, Yellow, Gray, Brown, Beige |
| `season`       | `TEXT`         | `NOT NULL`                           | Spring, Summer, Autumn, Winter                             |
| `event`        | `TEXT`         | `NOT NULL`                           | Casual, Formal, Party, Ethnic, Sports                      |
| `date_added`   | `TIMESTAMP(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | Sort key (`DESC`) in queries                               |

Foreign key: `wardrobes_userId_fkey` → `users(id)` `ON DELETE CASCADE ON UPDATE CASCADE`.

> The allowed-value lists are **not** database enums or validated in the backend. They are conventions in the mobile dropdowns and the AI vision prompt. The backend accepts any string.

## `CalendarEvent` — `calendar_events`

| Column      | Type           | Constraints / default                | Notes                                              |
| ----------- | -------------- | ------------------------------------ | -------------------------------------------------- |
| `id`        | `SERIAL`       | `PRIMARY KEY`                        |                                                    |
| `userId`    | `INTEGER`      | `NOT NULL`                           |                                                    |
| `title`     | `TEXT`         | `NOT NULL`                           |                                                    |
| `type`      | `TEXT`         | `NOT NULL`                           | Conventionally the same event taxonomy as wardrobe |
| `time`      | `TEXT`         | nullable                             | Display string, e.g. `"09:00 - 10:30"`             |
| `from`      | `TEXT`         | nullable                             | Start time string                                  |
| `to`        | `TEXT`         | nullable                             | End time string                                    |
| `dateKey`   | `TEXT`         | `NOT NULL`                           | Date bucket, format `YYYY-M-D` (no zero padding)   |
| `createdAt` | `TIMESTAMP(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` |                                                    |
| `updatedAt` | `TIMESTAMP(3)` | `NOT NULL`                           |                                                    |

Foreign key: `calendar_events_userId_fkey` → `users(id)` `ON DELETE CASCADE ON UPDATE CASCADE`.

`dateKey` is generated client-side by `getFormattedDateKey()` in `apps/mobile/app/dashboard.tsx` as `` `${year}-${month+1}-${day}` ``; queries match it exactly.

## Indexes, Constraints, Cascades

| Table             | Unique / index          | Cascade                      |
| ----------------- | ----------------------- | ---------------------------- |
| `admins`          | `email` unique          | —                            |
| `users`           | `email` unique          | —                            |
| `activity_logs`   | `(userId, date)` unique | — (no FK)                    |
| `devices`         | none                    | delete user → delete devices |
| `wardrobes`       | none                    | delete user → delete items   |
| `calendar_events` | none                    | delete user → delete events  |

Because of the cascades, deleting a user from either the mobile settings screen or the admin users page removes that user's wardrobe, events, and devices.

## SQLx Pool Setup

```rust
// apps/backend/src/db.rs
let ssl_mode = if is_local(database_url) {
    PgSslMode::Disable
} else {
    PgSslMode::Require
};
let options = PgConnectOptions::from_str(database_url)?
    .ssl_mode(ssl_mode);
PgPoolOptions::new()
    .max_connections(10)
    .connect_with(options)
    .await
```

- `main.rs` calls `db::connect(&config.database_url)` at startup and stores the `PgPool` in `AppState`.
- `db::run_migrations` applies every file in `./migrations` via `sqlx::migrate!` (used by `src/bin/migrate.rs`).
- SSL is disabled for URLs containing `localhost` / `127.0.0.1` and required otherwise.
- `Config::from_env` loads `DATABASE_URL`, `JWT_SECRET`, `PORT`, `OPENAI_API_KEY`, `OPENAI_BASE_URL`; `main` calls `dotenvy::dotenv()` first.
- Row structs in `src/models/mod.rs` map snake_case columns via `#[sqlx(rename = "...")]` and serialize camelCase via serde.

## Seed

`apps/backend/src/bin/seed.rs` (port of the archived `db/legacy-prisma/seed.ts`):

1. Reads `ADMIN_EMAIL` (default `admin@wearnext.com`) and `ADMIN_PASSWORD` (default `admin123456`).
2. If an admin with that email exists, exits without changes.
3. Otherwise bcrypt-hashes the password and creates `{ firstName: "Admin", lastName: "User", role: "CEO" }`.

Run with `corepack pnpm db:seed` (`cargo run --manifest-path apps/backend/Cargo.toml --bin seed`).

## Applying Schema Changes

```bash
# apply all pending SQLx migrations
corepack pnpm db:migrate      # cargo run --manifest-path apps/backend/Cargo.toml --bin migrate

# optional: seed the default admin
corepack pnpm db:seed         # cargo run --manifest-path apps/backend/Cargo.toml --bin seed
```

To change the schema, add a new numbered file under `apps/backend/migrations/` (do not edit an already-applied migration) and update the matching `FromRow` struct in `src/models/mod.rs` plus any SQL in `src/routes/*.rs`.

---

Last verified against: 2026-12-13 (working tree on `main`; `apps/backend/migrations/0001_baseline.sql`, `apps/backend/src/{db.rs,models/mod.rs,config.rs,bin/seed.rs,bin/migrate.rs}`, `apps/backend/src/routes/{admin_auth.rs,admin.rs}`, `apps/backend/db/legacy-prisma/{schema.prisma,seed.ts}`, `apps/mobile/app/dashboard.tsx`).

Update trigger:

- Any table, column, relation, enum, index, or cascade changes.
- A new migration is added or the migration tooling changes.
- Validation for wardrobe/event enums is introduced (then remove the “UI-only” caveats).
