# 03 — Database Schema

Source of truth: `apps/backend/prisma/schema.prisma`. Provider: **PostgreSQL**. Client: `prisma-client-js` with `engineType = "library"`, instantiated through the `@prisma/adapter-pg` driver adapter in `src/prisma/prisma.service.ts`.

> ⚠️ There is **no `prisma/migrations/` directory and no migration scripts** in `apps/backend/package.json`. The schema is applied to a database with `prisma db push` (or by adding migrations yourself). Do not claim a migration history exists.

## Enum

```prisma
enum AdminRole {
  CEO
  PROJECT_MANAGER
  SALES
  HR
}
```

Stored as a PostgreSQL enum. Default for a new `Admin` is `CEO` at the schema level, but `AdminAuthController` sets the role explicitly (first admin = `CEO`, all later = `PROJECT_MANAGER`).

## Models Overview

| Prisma model    | Table (`@@map`)   | Purpose                                      | Primary key                            |
| --------------- | ----------------- | -------------------------------------------- | -------------------------------------- |
| `Admin`         | `admins`          | Staff accounts for the admin panel           | `id Int @id @default(autoincrement())` |
| `User`          | `users`           | Consumer accounts                            | `id Int @id @default(autoincrement())` |
| `ActivityLog`   | `activity_logs`   | One row per user per day (no relation wired) | `id Int @id @default(autoincrement())` |
| `Device`        | `devices`         | Paired wearable device per user              | `id Int @id @default(autoincrement())` |
| `Wardrobe`      | `wardrobes`       | Clothing items                               | `id Int @id @default(autoincrement())` |
| `CalendarEvent` | `calendar_events` | Outfit/calendar events per user              | `id Int @id @default(autoincrement())` |

All primary keys are auto-incrementing integers (not UUIDs). All models include `createdAt`/`updatedAt` except `Wardrobe` (only `date_added`) and `ActivityLog` (both `date` and `createdAt`).

## `Admin` — `admins`

| Field       | Type        | Attributes / default            | Notes                      |
| ----------- | ----------- | ------------------------------- | -------------------------- |
| `id`        | `Int`       | `@id @default(autoincrement())` | JWT `sub`                  |
| `email`     | `String`    | `@unique`                       | Login identifier           |
| `password`  | `String`    | —                               | bcrypt hash (cost 10)      |
| `firstName` | `String`    | —                               | Required by schema         |
| `lastName`  | `String`    | —                               | Required by schema         |
| `role`      | `AdminRole` | `@default(CEO)`                 | Set explicitly on register |
| `darkMode`  | `Boolean`   | `@default(false)`               | Persisted preference       |
| `createdAt` | `DateTime`  | `@default(now())`               |                            |
| `updatedAt` | `DateTime`  | `@updatedAt`                    |                            |

No relations. Managed only by `AdminAuthController` / `AdminService`.

**Admin invariants enforced in code, not the DB:**

- Only one `CEO` may exist when changing roles (`updateSettings`).
- The last `CEO` cannot delete their own account (`deleteAdminAccount`).
- Only `CEO` may delete users / wardrobe items / events (`assertCanDelete`).

## `User` — `users`

| Field        | Type       | Attributes / default            | Notes                           |
| ------------ | ---------- | ------------------------------- | ------------------------------- |
| `id`         | `Int`      | `@id @default(autoincrement())` | JWT `sub`                       |
| `email`      | `String`   | `@unique`                       | Login identifier                |
| `password`   | `String`   | —                               | bcrypt hash (cost 10)           |
| `firstName`  | `String`   | —                               | Empty string allowed by service |
| `lastName`   | `String`   | —                               | Empty string allowed by service |
| `phone`      | `String?`  | nullable                        | Optional                        |
| `useCelsius` | `Boolean`  | `@default(true)`                | Temperature preference          |
| `darkMode`   | `Boolean`  | `@default(false)`               | Theme preference                |
| `createdAt`  | `DateTime` | `@default(now())`               | Used for “joined” sorting       |
| `updatedAt`  | `DateTime` | `@updatedAt`                    |                                 |

Relations (all one-to-many, cascade delete):

| Relation         | Child model       | FK                     |
| ---------------- | ----------------- | ---------------------- |
| `devices`        | `Device[]`        | `Device.userId`        |
| `wardrobes`      | `Wardrobe[]`      | `Wardrobe.userId`      |
| `calendarEvents` | `CalendarEvent[]` | `CalendarEvent.userId` |

`password` is stripped from every service response via destructuring (`const { password: _password, ...result }`).

## `ActivityLog` — `activity_logs`

| Field       | Type       | Attributes / default            |
| ----------- | ---------- | ------------------------------- |
| `id`        | `Int`      | `@id @default(autoincrement())` |
| `userId`    | `Int`      | —                               |
| `date`      | `DateTime` | `@default(now())`               |
| `createdAt` | `DateTime` | `@default(now())`               |
| `updatedAt` | `DateTime` | `@updatedAt`                    |

Constraints: `@@unique([userId, date])`.

> **No relation** to `User` is declared, and no backend code currently reads or writes this table. It is a dormant analytics placeholder.

## `Device` — `devices`

| Field             | Type       | Attributes / default            |
| ----------------- | ---------- | ------------------------------- |
| `id`              | `Int`      | `@id @default(autoincrement())` |
| `userId`          | `Int`      | —                               |
| `name`            | `String`   | —                               |
| `macAddress`      | `String`   | — (not unique)                  |
| `batteryLevel`    | `Int?`     | nullable                        |
| `firmwareVersion` | `String`   | —                               |
| `pairedAt`        | `DateTime` | `@default(now())`               |
| `updatedAt`       | `DateTime` | `@updatedAt`                    |

Relation: `user User @relation(fields: [userId], references: [id], onDelete: Cascade)`.

There is no device CRUD endpoint; admin user detail reads devices, mobile does not use them yet.

## `Wardrobe` — `wardrobes`

| Field          | Type       | Attributes / default            | Allowed values (enforced only by UI/AI prompts)            |
| -------------- | ---------- | ------------------------------- | ---------------------------------------------------------- |
| `id`           | `Int`      | `@id @default(autoincrement())` |                                                            |
| `userId`       | `Int`      | —                               |                                                            |
| `apparel_name` | `String`   | —                               | free text                                                  |
| `photo`        | `String?`  | nullable                        | local URI / URL / base64 data URI                          |
| `type`         | `String`   | —                               | Tops, Bottoms, Outerwear, Ethnic, Footwear, Accessories    |
| `material`     | `String`   | —                               | Cotton, Wool, Polyester, Denim, Leather, Silk, Linen       |
| `color`        | `String`   | —                               | Black, White, Red, Blue, Green, Yellow, Gray, Brown, Beige |
| `season`       | `String`   | —                               | Spring, Summer, Autumn, Winter                             |
| `event`        | `String`   | —                               | Casual, Formal, Party, Ethnic, Sports                      |
| `date_added`   | `DateTime` | `@default(now())`               | Sort key (`desc`) in queries                               |

Relation: `user User @relation(fields: [userId], references: [id], onDelete: Cascade)`.

> The allowed-value lists are **not** database enums or Zod-validated in the backend. They are conventions in the mobile dropdowns and the AI vision prompt. The backend accepts any string.

## `CalendarEvent` — `calendar_events`

| Field       | Type       | Attributes / default            | Notes                                              |
| ----------- | ---------- | ------------------------------- | -------------------------------------------------- |
| `id`        | `Int`      | `@id @default(autoincrement())` |                                                    |
| `userId`    | `Int`      | —                               |                                                    |
| `title`     | `String`   | —                               |                                                    |
| `type`      | `String`   | —                               | Conventionally the same event taxonomy as wardrobe |
| `time`      | `String?`  | nullable                        | Display string, e.g. `"09:00 - 10:30"`             |
| `from`      | `String?`  | nullable                        | Start time string                                  |
| `to`        | `String?`  | nullable                        | End time string                                    |
| `dateKey`   | `String`   | —                               | Date bucket, format `YYYY-M-D` (no zero padding)   |
| `createdAt` | `DateTime` | `@default(now())`               |                                                    |
| `updatedAt` | `DateTime` | `@updatedAt`                    |                                                    |

Relation: `user User @relation(fields: [userId], references: [id], onDelete: Cascade)`.

`dateKey` is generated client-side by `getFormattedDateKey()` in `apps/mobile/app/dashboard.tsx` as `` `${year}-${month+1}-${day}` ``; queries match it exactly.

## Indexes, Constraints, Cascades

| Table             | Unique / index          | Cascade                        |
| ----------------- | ----------------------- | ------------------------------ |
| `admins`          | `email` unique          | —                              |
| `users`           | `email` unique          | —                              |
| `activity_logs`   | `(userId, date)` unique | — (no FK)                      |
| `devices`         | none                    | delete `User` → delete devices |
| `wardrobes`       | none                    | delete `User` → delete items   |
| `calendar_events` | none                    | delete `User` → delete events  |

Because of the cascades, deleting a user from either the mobile settings screen or the admin users page removes that user's wardrobe, events, and devices.

## Prisma Client Setup

```ts
// apps/backend/src/prisma/prisma.service.ts
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: connectionString?.includes("localhost")
    ? false
    : { rejectUnauthorized: false },
});
super({ adapter: new PrismaPg(pool) });
```

- `PrismaService` connects on module init and closes both Prisma and the pool on destroy.
- SSL is disabled for `localhost` URLs and enabled (non-verifying) otherwise.
- `prisma.config.ts` reads `DATABASE_URL` from `dotenv/config` and points at `prisma/schema.prisma`.

## Seed

`apps/backend/prisma/seed.ts`:

1. Reads `ADMIN_EMAIL` (default `admin@wearnext.com`) and `ADMIN_PASSWORD` (default `admin123456`).
2. If an admin with that email exists, exits without changes.
3. Otherwise bcrypt-hashes the password and creates `{ firstName: "Admin", lastName: "User", role: "CEO" }`.

Run with `corepack pnpm --filter backend seed` (`ts-node prisma/seed.ts`).

## Applying Schema Changes

```bash
# current reality: no migrations
corepack pnpm --filter backend exec prisma db push

# regenerate client after edits (also runs on install)
corepack pnpm --filter backend exec prisma generate

# optional: seed
corepack pnpm --filter backend seed
```

If you introduce migrations deliberately, add `migrate` scripts and update this file plus [11](./11-development-workflows.md).

---

Last verified against: 2026-12-02 (working tree on `main`; `apps/backend/prisma/schema.prisma`, `apps/backend/prisma/seed.ts`, `apps/backend/prisma.config.ts`, `apps/backend/src/prisma/prisma.service.ts`, `apps/backend/src/admin/admin.service.ts`, `apps/mobile/app/dashboard.tsx`).

Update trigger:

- Any model, field, relation, enum, index, or cascade changes.
- A migration directory or migrate script is added.
- Validation for wardrobe/event enums is introduced (then remove the “UI-only” caveats).
