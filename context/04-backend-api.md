# 04 — Backend API

Source: `apps/backend/src`. Framework: **Rust + Axum 0.8** (Tokio, SQLx 0.9, `jsonwebtoken`). Base URL in development: `http://localhost:4000`.

> **No global route prefix.** Routes are exactly `/users/...`, `/wardrobe`, `/admin/...`, etc. There is no `/api` segment. Health/root is `GET /`.

## Bootstrap (`src/main.rs`)

| Concern     | Behavior                                                                                                    |
| ----------- | ----------------------------------------------------------------------------------------------------------- |
| CORS        | `CorsLayer` mirrors the request `Origin` and requested headers, allows credentials, all common HTTP methods |
| Body limits | `RequestBodyLimitLayer` at 50 MB (`50 * 1024 * 1024`), matching the old `express.json({ limit: "50mb" })`   |
| Listen      | `Config::port` (env `PORT`, default `4000`), host `0.0.0.0`                                                 |
| Env loading | `dotenvy::dotenv()` in `main.rs`; `Config::from_env` (`src/config.rs`)                                      |
| Logging     | `tracing-subscriber` with `RUST_LOG` (default `backend_rust=info,tower_http=info`)                          |

## Router Map & Throttling

`src/routes/mod.rs` merges the per-domain routers, adds a JSON 404 fallback, and applies `rate_limit::throttle` as a middleware layer.

| Router file                 | Base path          | Auth extractor | Throttle       |
| --------------------------- | ------------------ | -------------- | -------------- |
| `routes/root.rs`            | `/`                | none           | 10 / 60 s / IP |
| `routes/users.rs`           | `/users`           | none (public)  | 10 / 60 s / IP |
| `routes/wardrobe.rs`        | `/wardrobe`        | `AuthUser`     | 10 / 60 s / IP |
| `routes/calendar_events.rs` | `/calendar-events` | `AuthUser`     | 10 / 60 s / IP |
| `routes/ai.rs`              | `/ai`              | `AuthUser`     | 10 / 60 s / IP |
| `routes/admin_auth.rs`      | `/admin/auth`      | none           | 5 / 60 s / IP  |
| `routes/admin.rs`           | `/admin`           | `AdminContext` | 30 / 60 s / IP |

`src/rate_limit.rs` uses a **per-IP, per-handler fixed 60-second window**. The bucket key is `ip|method|matched_path`, so each route is counted independently (mirroring the previous throttler). Exceeding the limit returns `429` with `{ "statusCode": 429, "message": "ThrottlerException: Too Many Requests" }` and a `Retry-After` header.

If a 429 appears during development, it is usually this throttle, not a bug.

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

Implementation notes (`routes/users.rs`):

- `register` hashes with bcrypt cost 10, rejects duplicate email with `409`, signs a token immediately.
- `login` compares the bcrypt hash; wrong email/password → `401 "Invalid email or password"`.
- `find/by-email` lowercases + trims the email before lookup; missing → `401`.
- `delete_account` requires a non-empty password and verifies it with bcrypt. Cascade removes wardrobe/events/devices.
- `update_profile` rejects an email already used by another user (`409`).
- `logout` is a no-op (JWTs are stateless; clients discard them).
- Missing-user lookups in these handlers return `401` (not `404`), matching the old service behavior.

### Wardrobe — `/wardrobe` (`AuthUser`)

| Method | Path            | Body / Query                                                     | Returns                   |
| ------ | --------------- | ---------------------------------------------------------------- | ------------------------- |
| POST   | `/wardrobe`     | `{ apparel_name, photo?, type, material, color, season, event }` | created item — 201        |
| GET    | `/wardrobe`     | `?search=&type=&material=&color=&season=`                        | item array (newest first) |
| GET    | `/wardrobe/:id` | path id                                                          | item or 404               |
| PUT    | `/wardrobe/:id` | partial item fields                                              | updated item or 404       |
| DELETE | `/wardrobe/:id` | path id                                                          | deleted item or 404       |

- All queries are scoped to `AuthUser.sub` (`"userId" = $1`), so a user can never read another user's wardrobe.
- `search` maps to `apparel_name ILIKE '%' || $2 || '%'`; empty-string filters are treated as absent.
- `PUT` only updates the known item columns via `COALESCE` (it does **not** write `userId` or timestamps).
- `DELETE` returns the deleted row, not `{ success }`.

### Calendar Events — `/calendar-events` (`AuthUser`)

| Method | Path                   | Body / Query                                  | Returns                           |
| ------ | ---------------------- | --------------------------------------------- | --------------------------------- |
| POST   | `/calendar-events`     | `{ title, type, time?, from?, to?, dateKey }` | created event — 201               |
| GET    | `/calendar-events`     | `?dateKey=`                                   | event array ordered by `from ASC` |
| PUT    | `/calendar-events/:id` | same fields as create                         | updated event or 404              |
| DELETE | `/calendar-events/:id` | path id                                       | deleted event or 404              |

- Scoped by `userId`; ownership is enforced in the `WHERE id = $1 AND "userId" = $2` clause.
- Empty `dateKey` is treated as absent.
- No `GET /:id` single-event route.

### AI — `/ai` (`AuthUser`)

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
- The first admin created (when `COUNT(*) FROM admins === 0`) gets `CEO`; every subsequent admin gets `PROJECT_MANAGER`.
- Errors: duplicate email → `409`; bad credentials → `401`; unexpected → `500` with a generic message.
- `user` is the admin row mapped to `AdminPublic` (no `password`).

### Admin Resources — `/admin` (`AdminContext`, 30 req/min)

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

Behavior details (`routes/admin.rs`):

- `AdminContext` loads the admin by `AuthUser.sub`; non-admins get `403 "Admin access required"`.
- Delete operations call `ensure_ceo` → only role `CEO` may delete (`403 "Only CEO can delete resources"`).
- `delete_account` refuses if the target is the **only CEO** (`403`).
- `update_settings` refuses assigning `CEO` if another CEO exists; only one CEO allowed.
- Search on users matches first name, last name, or email (case-insensitive). Wardrobe search matches name/type/material/color. Events search matches title/type.
- `recentUsers` (5), `recentItems` (5, with user summary), `recentEvents` (5, with user summary) are ordered by `createdAt` / `date_added` desc.
- Group-by stats return flat arrays shaped like `[{ "type": "Tops", "_count": 12 }]` (not the nested `_count._all` form).
- `page`/`limit` are clamped: values `<= 0` fall back to `1` / `20`.

## Auth Extractors (`src/auth/extractors.rs`)

```
Authorization: Bearer <token>
```

`AuthUser` implements `FromRequestParts<AppState>`:

1. Extracts the bearer token.
2. Verifies HS256 with `JWT_SECRET` (fallback `wearnextsupersecretjwtkey`).
3. On success yields `{ sub, email, role? }`.
4. **Fallback:** if no/invalid token, it reads `x-user-email`; if a `users` row with that email exists, it authenticates as them. This header is sent automatically by the mobile axios interceptor.
5. Otherwise → `401` (`"Invalid token"` if a token was supplied, `"No token provided"` if not).

`AdminContext` runs `AuthUser` first, then loads `admins` by `sub`; missing → `403 "Admin access required"`.

See [08-auth-and-security.md](./08-auth-and-security.md) for the security implications.

## Request/Response Contracts

| Concern           | Reality                                                                                         |
| ----------------- | ----------------------------------------------------------------------------------------------- |
| Response envelope | **None.** Handlers return plain JSON objects/arrays or `AppError`.                              |
| Global validation | **None.** Serde only enforces the declared field types; there is no schema/Zod validation.      |
| Error shape       | `{ statusCode, message, error? }` — `error` is the standard HTTP label for 4xx; `500` omits it. |
| Passwords         | Never serialized: rows map to `UserPublic` / `AdminPublic` before returning.                    |
| Pagination        | `page`/`limit` parsed as integers; `<= 0` clamps to `1`/`20`; `totalPages = ceil(total/limit)`. |
| Date fields       | `TIMESTAMP(3)` values serialized to ISO-8601 UTC strings with milliseconds + `Z`.               |
| IDs               | Numbers in JSON.                                                                                |

Known deviations from the retired backend:

- Malformed JSON is rejected by Axum/Serde with `400` or `422` (the previous backend often produced `400`/`500`).
- An out-of-range `role` value deserializes to `422` (the previous backend would fail with `500`).
- Negative/zero `page` or `limit` are clamped instead of reaching the query.

## Validation & Error Notes

- Bodies are typed structs in each `routes/*.rs` module with `#[serde(default)]` for optional fields; unknown extra fields are ignored.
- Required strings (e.g. `email`, `password`, `apparel_name`) must be present and have the right JSON type, or the request fails with `400/422`.
- `AppError` (`src/error.rs`) maps `BadRequest`, `Unauthorized`, `Forbidden`, `NotFound`, `Conflict`, and `Internal` to the corresponding status codes and the Nest-style body.
- Internal errors are logged with `tracing::error!` and return a generic `"Internal server error"` message.

## Adding a Route (summary — full recipe in [13](./13-feature-extension-guide.md))

1. Add a new SQLx migration under `apps/backend/migrations/` and update `src/models/mod.rs` ([03](./03-database-schema.md)).
2. Add handlers in a `src/routes/<resource>.rs` module (or extend an existing one).
3. Build a `Router` in that module and merge it in `src/routes/mod.rs`.
4. Use `AuthUser` for user-owned resources; scope every query by `user.sub`.
5. For admin routes, add handlers to `routes/admin.rs` (already wrapped by `AdminContext` and the 30/min throttle).
6. Add the client API function in `apps/admin/src/lib/api.ts` and/or the mobile axios call.
7. Run `corepack pnpm bruno:generate` if the route should appear in the Bruno collection, then update this file and [14](./14-updating-the-context.md).

---

Last verified against: 2026-12-13 (working tree on `main`; `apps/backend/src/{main.rs,lib.rs,config.rs,state.rs,error.rs,rate_limit.rs,db.rs,models/mod.rs}`, `apps/backend/src/routes/{mod.rs,root.rs,users.rs,wardrobe.rs,calendar_events.rs,ai.rs,admin_auth.rs,admin.rs}`, `apps/backend/src/auth/{jwt.rs,password.rs,extractors.rs}`).

Update trigger:

- A route, extractor, throttle, or router wiring changes.
- Validation/envelope behavior is introduced (remove the “none” caveats).
- The error envelope or known deviations change.
