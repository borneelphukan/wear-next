# 08 — Auth & Security

WearNext has **two completely separate auth systems**:

| System   | Table   | Used by     | Token storage                   | Guard (extractor)                     |
| -------- | ------- | ----------- | ------------------------------- | ------------------------------------- |
| Consumer | `User`  | mobile app  | `AsyncStorage["userSession"]`   | `AuthUser` (`src/auth/extractors.rs`) |
| Admin    | `Admin` | admin panel | `localStorage["admin_session"]` | `AuthUser` + `AdminContext`           |

They share the same JWT signing secret (`JWT_SECRET`) and `jsonwebtoken` HS256 implementation (`src/auth/jwt.rs`), but tokens target different tables. A consumer token will not satisfy `AdminContext` (the `sub` won't exist in `admins`).

## Consumer Auth

### Register — `POST /users/register`

```
body: { email, password, firstName?, lastName?, phone? }
```

1. Look up `User` by email → duplicate throws `409`.
2. `bcrypt.hash(password, 10)` (`src/auth/password.rs`).
3. Create user with `firstName`/`lastName` defaulting to `""`, `phone` defaulting to `""`.
4. Sign `{ sub: user.id, email, iat }`.
5. Return `{ user, accessToken }` (password omitted by `UserPublic`).

### Login — `POST /users/login`

1. Find user by exact email.
2. `bcrypt.compare(password, user.password)`.
3. Any mismatch → `401 "Invalid email or password"`.
4. Sign the same payload; return `{ user, accessToken }`.

### Token

| Property   | Value                                                                        |
| ---------- | ---------------------------------------------------------------------------- |
| Payload    | `{ sub: <userId>, email, iat }`                                              |
| Secret     | `process.env.JWT_SECRET` or `"wearnextsupersecretjwtkey"`                    |
| Expiry     | **None** — tokens carry no `exp` claim and verification does not enforce one |
| Transport  | `Authorization: Bearer <token>`                                              |
| Refresh    | None                                                                         |
| Revocation | None (stateless JWT; `POST /users/logout` is a no-op)                        |

### `AuthUser` behavior (`src/auth/extractors.rs`)

```
1. Read Authorization: Bearer <token>.
2. If present: verify with JWT_SECRET. On success → AuthUser { sub, email, role? }.
3. If absent or invalid:
     read x-user-email header
     find User by that email
     if found → AuthUser { sub: user.id, email: user.email }
4. Otherwise → 401 ("Invalid token" if a token was supplied, else "No token provided").
```

The mobile axios interceptor sends both `Authorization` **and** `x-user-email` on every request, so an expired/invalid token silently falls back to the email path as long as the email still exists.

### Consumer endpoints that mutate

| Action                        | Extra proof required             |
| ----------------------------- | -------------------------------- |
| `DELETE /users/:id`           | Correct account password in body |
| `POST /users/:id/profile`     | None beyond auth                 |
| `POST /users/:id/preferences` | None beyond auth                 |

## Admin Auth

### Register — `POST /admin/auth/register` (5 req/min)

1. Reject duplicate admin email (`409`).
2. `COUNT(*) FROM admins`.
3. Role = `CEO` if count is 0, else `PROJECT_MANAGER`.
4. bcrypt hash (cost 10) → create → sign `{ sub, email, role, iat }`.
5. Return `{ user, accessToken }`.

> Registration is **open to anyone** who can reach the API. There is no invite code or approval. The only protection is that only the very first account is CEO and the endpoint is throttled.

### Login — `POST /admin/auth/login` (5 req/min)

bcrypt compare; failure → `401`; success → `{ user (no password), accessToken }`.

### Token

| Property | Value                                              |
| -------- | -------------------------------------------------- |
| Payload  | `{ sub: <adminId>, email, role, iat }`             |
| Expiry   | **None** — no `exp` claim, matching the user token |
| Refresh  | None                                               |
| Logout   | Client removes localStorage; no server revocation  |

### Extractor chain on `/admin/*`

1. `AuthUser` — verifies the token / email fallback and yields the caller.
2. `AdminContext` — loads `admins` by `AuthUser.sub`; if missing → `403 "Admin access required"`.

Admin role rules enforced in `routes/admin.rs`:

| Rule                                  | Where                                    | On violation                          |
| ------------------------------------- | ---------------------------------------- | ------------------------------------- |
| Only `CEO` may delete user/item/event | `ensure_ceo`                             | `403 "Only CEO can delete resources"` |
| Only one `CEO` at a time              | `update_settings` checks for another CEO | `403`                                 |
| Cannot delete the last `CEO` account  | `delete_account` counts CEOs             | `403`                                 |
| Admin cannot delete another admin     | No such route exists                     | —                                     |

The dashboard UI hides delete buttons when `isCEO` is false, but the backend enforces it too.

## Password Handling

- bcrypt cost **10** on both tables (`src/auth/password.rs`).
- Passwords are never returned: rows are mapped to `UserPublic` / `AdminPublic`; admin user detail never selects `password` into a response.
- No password change endpoint exists for either user type.
- Deletion confirmation uses the current password for consumers; admins can delete their own account without re-entering a password.

## Rate Limiting

| Scope                | Limit          |
| -------------------- | -------------- |
| Global (all routes)  | 10 / 60 s / IP |
| `/admin/*` resources | 30 / 60 s      |
| `/admin/auth/*`      | 5 / 60 s       |

Throttling is the main brute-force mitigation. There is no per-account lockout, CAPTCHA, or login-attempt counter.

## Client-Side Session Handling

### Admin (`apps/admin/src/lib/auth.tsx`)

- Loads `admin_session` from localStorage on mount; sets `ready`.
- **Does not validate the token** — a stale session renders the shell until a request fails.
- No automatic logout on 401; pages show an error note.
- Dark mode applied by toggling `.dark` on `<html>`.

### Mobile (mobile app)

- `AsyncStorage["userSession"]` stores `{ id, firstName, lastName?, email, token }`.
- The axios client attaches `Bearer` + `x-user-email`.
- 401/429 are logged, not redirected.
- Logout clears `userSession`; dashboard data caches (`ai_chat_history`, `dashboard_data_cache`) are **not** cleared on logout.

## Data Isolation

- Every consumer resource query is scoped by `AuthUser.sub` (`userId`). Wardrobe and calendar use `WHERE id = $1 AND "userId" = $2` before update/delete.
- Admin reads are global by design.
- Deleting a user cascades wardrobe, calendar events, and devices at the DB level.

## Security Caveats (real, current behavior)

> These are properties of the code, not recommendations. Document them honestly.

| #   | Caveat                                                                                                               | Impact                                                                                   |
| --- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 1   | `AuthUser` accepts `x-user-email` as authentication when the token is missing/invalid.                               | Anyone who knows a registered email can impersonate that user if they can reach the API. |
| 2   | JWT secret falls back to the hardcoded string `wearnextsupersecretjwtkey` when `JWT_SECRET` is unset.                | Tokens are forgeable in any deployment missing the env var.                              |
| 3   | Tokens have no `exp` claim and are never rejected for age.                                                           | A leaked token is valid indefinitely unless the user is deleted.                         |
| 4   | Admin registration is public and unapproved.                                                                         | Anyone can create a `PROJECT_MANAGER` admin; the first caller can become CEO.            |
| 5   | No request validation beyond JSON field types. Backend accepts short/blank passwords and arbitrary taxonomy strings. | Client-side Zod is bypassable via direct API calls.                                      |
| 6   | CORS mirrors any request origin with credentials enabled.                                                            | Any origin is allowed.                                                                   |
| 7   | Body limit is 50 MB.                                                                                                 | Large payloads accepted (needed for base64 images).                                      |
| 8   | No Helmet-equivalent security headers, no CSRF tokens.                                                               | Bearer-in-header design avoids cookie CSRF, but there is no header hardening.            |
| 9   | No rate limit on consumer login beyond the global 10/min.                                                            | Password brute force is only slowed, not locked.                                         |
| 10  | Admin/consumer logout does not invalidate tokens server-side.                                                        | Clients can discard tokens, but stolen tokens remain valid.                              |
| 11  | Malformed JSON / invalid role values return `400/422` rather than the retired backend's `400/500`.                   | Clients that special-cased the old status codes may need to handle `422`.                |

## Changing Auth Safely — Checklist

1. If you touch token payloads, update both `AuthUser` / `AdminContext` expectations and the client types.
2. If you add refresh tokens, add storage, rotation, and server-side revocation; do not reuse the current non-expiring access token.
3. If you remove the `x-user-email` fallback, remove the mobile interceptor header at the same time and verify legacy sessions migrate.
4. If you require a real `JWT_SECRET`, make startup fail fast (currently it does not).
5. Update this file and [04](./04-backend-api.md)/[05](./05-admin-web-app.md)/[06](./06-mobile-app.md) accordingly.

---

Last verified against: 2026-12-13 (working tree on `main`; `apps/backend/src/{auth/jwt.rs,auth/password.rs,auth/extractors.rs,routes/users.rs,routes/admin_auth.rs,routes/admin.rs,rate_limit.rs,main.rs,state.rs}`, `apps/admin/src/lib/auth.tsx`, `apps/mobile/api/axiosInstance.ts`, `apps/mobile/app/login.tsx`).

Update trigger:

- Any token payload, expiry, guard, role, or storage behavior changes.
- A caveat above is fixed (remove the row).
- A new auth method (OTP, OAuth, refresh) is added.
