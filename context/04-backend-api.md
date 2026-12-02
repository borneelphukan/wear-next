# 04 — Backend API

Source: `apps/backend/src`. Framework: NestJS 11 + Express 5. Base URL in development: `http://localhost:4000`.

> **No global route prefix.** Routes are exactly `/users/...`, `/wardrobe`, `/admin/...`, etc. There is no `/api` segment. Health/root is `GET /`.

## Bootstrap (`src/main.ts`)

| Concern     | Behavior                                                                                             |
| ----------- | ---------------------------------------------------------------------------------------------------- |
| CORS        | `enableCors({ origin: true, methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS', credentials: true })` |
| Body limits | `express.json({ limit: '50mb' })`, `express.urlencoded({ extended: true, limit: '50mb' })`           |
| Listen      | `process.env.PORT \|\| 4000`, host `0.0.0.0`                                                         |
| Env loading | `import 'dotenv/config'` in `main.ts`; `ConfigModule.forRoot({ isGlobal: true })`                    |

## Global Guards & Throttling

`app.module.ts` registers `ThrottlerGuard` as `APP_GUARD` and `ThrottlerModule.forRoot([{ ttl: 60000, limit: 10 }])`.

| Scope                 | Limit                   | Source                                              |
| --------------------- | ----------------------- | --------------------------------------------------- |
| All routes (default)  | 10 requests / 60 s / IP | `APP_GUARD`                                         |
| `AdminController`     | 30 requests / 60 s      | `@Throttle({ default: { limit: 30, ttl: 60000 } })` |
| `AdminAuthController` | 5 requests / 60 s       | `@Throttle({ default: { limit: 5, ttl: 60000 } })`  |

If a 429 appears during development, it is usually this throttle, not a bug.

## Module → Controller Map

| Module                 | Controller                 | Guard(s)                           | Base path          |
| ---------------------- | -------------------------- | ---------------------------------- | ------------------ |
| `AppModule`            | `AppController`            | global throttler                   | `/`                |
| `UsersModule`          | `UsersController`          | none (public)                      | `/users`           |
| `WardrobeModule`       | `WardrobeController`       | `AuthGuard`                        | `/wardrobe`        |
| `CalendarEventsModule` | `CalendarEventsController` | `AuthGuard`                        | `/calendar-events` |
| `AiModule`             | `AiController`             | `AuthGuard`                        | `/ai`              |
| `AdminModule`          | `AdminAuthController`      | none + 5/min throttle              | `/admin/auth`      |
| `AdminModule`          | `AdminController`          | `AuthGuard`, `AdminGuard` + 30/min | `/admin`           |

## Route Reference

### Root

| Method | Path | Guard | Returns                                   |
| ------ | ---- | ----- | ----------------------------------------- |
| GET    | `/`  | none  | `"Welcome to WearNext API!"` (plain text) |

### Users — `/users` (public)

| Method | Path                     | Body / Query                                         | Returns                                                      |
| ------ | ------------------------ | ---------------------------------------------------- | ------------------------------------------------------------ |
| POST   | `/users/register`        | `{ email, password, firstName?, lastName?, phone? }` | `{ user, accessToken }` — 201                                |
| POST   | `/users/login`           | `{ email, password }`                                | `{ user, accessToken }` — 200                                |
| POST   | `/users/logout`          | —                                                    | `{ success: true, message: "Logged out successfully" }`      |
| GET    | `/users/find/by-email`   | `?email=`                                            | user (no password)                                           |
| GET    | `/users/:id`             | path id                                              | user (no password)                                           |
| DELETE | `/users/:id`             | `{ password }`                                       | `{ success: true, message: "Account deleted successfully" }` |
| POST   | `/users/:id/preferences` | `{ useCelsius?, darkMode? }`                         | updated user (no password)                                   |
| POST   | `/users/:id/profile`     | `{ firstName?, lastName?, email?, phone? }`          | updated user (no password)                                   |

Implementation notes:

- `register` hashes with bcrypt cost 10, rejects duplicate email with `409 ConflictException`, signs a token immediately.
- `login` compares bcrypt hash; wrong email/password → `401 UnauthorizedException("Invalid email or password")`.
- `find/by-email` lowercases + trims the email before lookup; missing → `401`.
- `deleteUser` requires a non-empty password and verifies it with bcrypt. Cascade removes wardrobe/events/devices.
- `updateProfile` rejects an email already used by another user (`409`).
- `logout` is a no-op (JWTs are stateless; clients discard them).

### Wardrobe — `/wardrobe` (AuthGuard)

| Method | Path            | Body / Query                                                     | Returns                   |
| ------ | --------------- | ---------------------------------------------------------------- | ------------------------- |
| POST   | `/wardrobe`     | `{ apparel_name, photo?, type, material, color, season, event }` | created item              |
| GET    | `/wardrobe`     | `?search=&type=&material=&color=&season=`                        | item array (newest first) |
| GET    | `/wardrobe/:id` | path id                                                          | item or 404               |
| PUT    | `/wardrobe/:id` | partial item fields                                              | updated item or 404       |
| DELETE | `/wardrobe/:id` | path id                                                          | deleted item or 404       |

- All queries scoped to `req.user.sub` (`userId`), so a user can never read another user's wardrobe.
- `search` maps to `apparel_name contains, mode: insensitive`.
- `PUT` passes the raw body to Prisma `update` (any writable field accepted).
- `DELETE` returns the deleted Prisma row, not `{ success }`.

### Calendar Events — `/calendar-events` (AuthGuard)

| Method | Path                   | Body / Query                                  | Returns                           |
| ------ | ---------------------- | --------------------------------------------- | --------------------------------- |
| POST   | `/calendar-events`     | `{ title, type, time?, from?, to?, dateKey }` | created event                     |
| GET    | `/calendar-events`     | `?dateKey=`                                   | event array ordered by `from asc` |
| PUT    | `/calendar-events/:id` | same fields as create                         | updated event or 404              |
| DELETE | `/calendar-events/:id` | path id                                       | deleted event or 404              |

- Scoped by `userId`; ownership checked with `findFirst({ id, userId })`.
- No `GET /:id` single-event route.

### AI — `/ai` (AuthGuard)

| Method | Path                  | Body                                              | Returns                                                  |
| ------ | --------------------- | ------------------------------------------------- | -------------------------------------------------------- |
| POST   | `/ai/chat`            | `{ message, conversationHistory?, weatherData? }` | `{ reply, recommendedItems, model, usage }`              |
| POST   | `/ai/analyze-apparel` | `{ image }` (base64, no data-URI prefix)          | `{ apparel_name, type, material, color, season, event }` |

Full behavior in [09-ai-stylist.md](./09-ai-stylist.md).

### Admin Auth — `/admin/auth` (public, 5 req/min)

| Method | Path                   | Body                                       | Returns                       |
| ------ | ---------------------- | ------------------------------------------ | ----------------------------- |
| POST   | `/admin/auth/register` | `{ firstName, lastName, email, password }` | `{ user, accessToken }` — 201 |
| POST   | `/admin/auth/login`    | `{ email, password }`                      | `{ user, accessToken }` — 200 |

- **Open registration:** anyone who can reach the API can create an admin account.
- The first admin created (when `Admin.count() === 0`) gets `CEO`; every subsequent admin gets `PROJECT_MANAGER`.
- Errors: duplicate email → `409`; bad credentials → `401`; unexpected → `500` with the underlying message.
- `user` is the admin row without `password`.

### Admin Resources — `/admin` (AuthGuard + AdminGuard, 30 req/min)

| Method | Path                     | Query / Body                              | Returns                                                                                   |
| ------ | ------------------------ | ----------------------------------------- | ----------------------------------------------------------------------------------------- |
| GET    | `/admin/dashboard/stats` | —                                         | `{ totalUsers, totalWardrobeItems, totalEvents, recentUsers, recentItems, recentEvents }` |
| GET    | `/admin/users`           | `?search=&page=&limit=` (defaults 1 / 20) | `{ users, total, page, limit, totalPages }`                                               |
| GET    | `/admin/users/:id`       | path id                                   | user detail incl. `wardrobes`, `calendarEvents`, `devices`                                |
| DELETE | `/admin/users/:id`       | —                                         | `{ success: true, message: "User deleted" }`                                              |
| GET    | `/admin/wardrobe`        | `?search=&page=&limit=`                   | `{ items, total, page, limit, totalPages }`                                               |
| GET    | `/admin/wardrobe/stats`  | —                                         | `{ totalItems, byType, byMaterial, byColor, bySeason }`                                   |
| DELETE | `/admin/wardrobe/:id`    | —                                         | `{ success: true, message: "Item deleted" }`                                              |
| GET    | `/admin/events`          | `?search=&page=&limit=`                   | `{ events, total, page, limit, totalPages }`                                              |
| GET    | `/admin/events/stats`    | —                                         | `{ totalEvents, uniqueUsers, byType }`                                                    |
| DELETE | `/admin/events/:id`      | —                                         | `{ success: true, message: "Event deleted" }`                                             |
| DELETE | `/admin/account`         | —                                         | `{ success: true, message: "Admin account deleted" }`                                     |
| PATCH  | `/admin/settings`        | `{ darkMode?, role? }`                    | updated admin (no password)                                                               |

Behavior details:

- `AdminGuard` loads the `Admin` by `req.user.sub`; non-admins get `403`.
- Delete operations call `assertCanDelete(adminId)` → only role `CEO` may delete.
- `deleteAdminAccount` refuses if the target is the **only CEO** (`403`).
- `updateSettings` refuses assigning `CEO` if another CEO exists; only one CEO allowed.
- Search on users matches first name, last name, or email (case-insensitive). Wardrobe search matches name/type/material/color. Events search matches title/type.
- `recentUsers` (5), `recentItems` (5, with user summary), `recentEvents` (5, with user summary) are ordered by `createdAt` / `date_added` desc.
- Group-by stats return Prisma arrays shaped like `[{ type: "Tops", _count: 12 }]` or `[{ type: "Tops", _count: { _all: 12 } }]`; the admin client normalizes both (see `countOf` in `apps/admin/src/lib/format.ts`).

## Auth Guard (`src/auth/auth.guard.ts`)

```
Authorization: Bearer <token>
```

1. Extracts the bearer token.
2. Verifies with `JWT_SECRET` (fallback `wearnextsupersecretjwtkey`).
3. On success sets `request.user = payload` (`{ sub, email }` or `{ sub, email, role }`).
4. **Fallback:** if no/invalid token, it reads `x-user-email`; if a `User` with that email exists, it authenticates as them. This header is sent automatically by the mobile axios interceptor.
5. Otherwise throws `401`.

See [08-auth-and-security.md](./08-auth-and-security.md) for the security implications.

## Request/Response Contracts

| Concern           | Reality                                                                                              |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| Response envelope | **None.** Controllers return plain objects/arrays or Nest exceptions.                                |
| Global validation | **None.** No `ValidationPipe`, no Zod pipe; bodies are typed inline as `any` or inline object types. |
| Error shape       | Nest default `{ statusCode, message, error }` (message may be a string or array).                    |
| Passwords         | Always stripped (`{ password: _password, ...rest }`).                                                |
| Pagination        | `page`/`limit` parsed with `Number(x) \|\| default`; `totalPages = ceil(total/limit)`.               |
| Date fields       | Prisma `DateTime` serialized to ISO strings by JSON.                                                 |
| IDs               | Numbers in JSON.                                                                                     |

## Dependencies Declared but Unused at Runtime

`class-validator`, `class-transformer`, `@nestjs/mapped-types`, `passport`, `passport-jwt`, `@nestjs/passport`, `@wear-next/shared` are in `apps/backend/package.json` but there is no validation pipe or Passport strategy wired (guards are custom). Removing them is safe but out of scope unless requested.

## Adding a Route (summary — full recipe in [13](./13-feature-extension-guide.md))

1. Add/update the Prisma model ([03](./03-database-schema.md)) and run `prisma db push` + `generate`.
2. Create `src/<resource>/<resource>.module.ts`, `.controller.ts`, `.service.ts`.
3. Register the module in `app.module.ts` imports.
4. Use `@UseGuards(AuthGuard)` for user-owned resources; scope every query by `req.user.sub`.
5. For admin routes, add handlers to `AdminController` / `AdminService` (already guarded and throttled).
6. Add the client API function in `apps/admin/src/lib/api.ts` and/or mobile `axiosInstance` call.
7. Update this file and [14](./14-updating-the-context.md).

---

Last verified against: 2026-12-02 (working tree on `main`; `apps/backend/src/main.ts`, `app.module.ts`, every controller/service under `src/{users,wardrobe,calendar-events,ai,admin,auth}`, `admin/admin.guard.ts`).

Update trigger:

- A controller route, guard, throttle, or module wiring changes.
- Validation/envelope behavior is introduced (remove the “none” caveats).
- A declared-but-unused dependency is wired or removed.
