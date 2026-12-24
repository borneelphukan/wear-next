# 13 — Feature Extension Guide

End-to-end recipes for the changes you are most likely to make. Follow the layers in order: **schema → backend → shared type/schema (if any) → admin → mobile → docs**.

## Conventions to Copy

| Concern          | Convention                                                                            |
| ---------------- | ------------------------------------------------------------------------------------- |
| Backend route    | `src/routes/<resource>.rs` with handler fns + a `pub fn router() -> Router<AppState>` |
| Backend wiring   | `merge` the new router in `src/routes/mod.rs`                                         |
| Ownership        | User resources scope every query with `AuthUser.sub` (`"userId" = $1`)                |
| Admin access     | Add handlers to `src/routes/admin.rs` (already wrapped by `AdminContext` + 30/min)    |
| Errors           | Return `AppError::{BadRequest,Unauthorized,Forbidden,NotFound,Conflict}`              |
| Passwords        | Never serialize; map rows to `UserPublic` / `AdminPublic`                             |
| Admin API client | Add a typed function in `apps/admin/src/lib/api.ts`                                   |
| Admin types      | Add interfaces in `apps/admin/src/lib/types.ts`                                       |
| Admin page       | `src/app/(dashboard)/<route>/page.tsx`, `"use client"`, use `AppShell` layout         |
| Mobile API       | Use `api/axiosInstance` (token + email headers are automatic)                         |
| Mobile state     | Add to `dashboard.tsx` only if shared across tabs; prefer local state                 |
| Docs             | Update the relevant numbered file + [14](./14-updating-the-context.md)                |

---

## Recipe 1 — Add a Backend Resource (user-owned)

Example: “outfits”.

### 1. Schema

Create `apps/backend/migrations/0002_outfits.sql`:

```sql
CREATE TABLE IF NOT EXISTS outfits (
    id          SERIAL PRIMARY KEY,
    "userId"    INTEGER NOT NULL,
    name        TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT outfits_userId_fkey FOREIGN KEY ("userId")
        REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
);
```

Then add a row struct in `apps/backend/src/models/mod.rs`:

```rust
#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Outfit {
    pub id: i32,
    #[serde(rename = "userId")]
    #[sqlx(rename = "userId")]
    pub user_id: i32,
    pub name: String,
    #[serde(with = "datetime")]
    #[sqlx(rename = "createdAt")]
    pub created_at: NaiveDateTime,
    #[serde(with = "datetime")]
    #[sqlx(rename = "updatedAt")]
    pub updated_at: NaiveDateTime,
}
```

Apply it:

```bash
corepack pnpm db:migrate
```

### 2. Route module

`apps/backend/src/routes/outfits.rs`:

```rust
use axum::{extract::{Path, State}, http::StatusCode, routing::get, Json, Router};
use crate::{auth::extractors::AuthUser, error::{AppError, AppResult}, models::Outfit, state::AppState};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/outfits", get(find_all).post(create))
        .route("/outfits/{id}", axum::routing::delete(remove))
}

async fn find_all(user: AuthUser, State(state): State<AppState>) -> AppResult<Json<Vec<Outfit>>> {
    let items = sqlx::query_as(
        r#"SELECT * FROM outfits WHERE "userId" = $1 ORDER BY "createdAt" DESC"#,
    )
    .bind(user.sub)
    .fetch_all(&state.pool)
    .await
    .map_err(|err| AppError::Internal(err.into()))?;
    Ok(Json(items))
}

async fn create(
    user: AuthUser,
    State(state): State<AppState>,
    Json(body): Json<serde_json::Value>,
) -> AppResult<(StatusCode, Json<Outfit>)> {
    let name = body["name"].as_str().unwrap_or_default();
    let outfit: Outfit = sqlx::query_as(
        r#"INSERT INTO outfits ("userId", name, "updatedAt")
           VALUES ($1, $2, CURRENT_TIMESTAMP) RETURNING *"#,
    )
    .bind(user.sub)
    .bind(name)
    .fetch_one(&state.pool)
    .await
    .map_err(|err| AppError::Internal(err.into()))?;
    Ok((StatusCode::CREATED, Json(outfit)))
}

async fn remove(
    user: AuthUser,
    State(state): State<AppState>,
    Path(id): Path<i32>,
) -> AppResult<Json<Outfit>> {
    let deleted: Option<Outfit> = sqlx::query_as(
        r#"DELETE FROM outfits WHERE id = $1 AND "userId" = $2 RETURNING *"#,
    )
    .bind(id)
    .bind(user.sub)
    .fetch_optional(&state.pool)
    .await
    .map_err(|err| AppError::Internal(err.into()))?;

    deleted.map(Json).ok_or_else(|| AppError::NotFound("Outfit not found".to_string()))
}
```

Prefer typed `Deserialize` structs over `serde_json::Value` for request bodies (as the existing route modules do); the `Value` form above is only shorthand.

### 3. Register

In `apps/backend/src/routes/mod.rs`, add `pub mod outfits;` and `.merge(outfits::router())`.

### 4. Admin (if staff must see/delete it)

- Add handlers to `src/routes/admin.rs` (`GET /admin/outfits`, `DELETE /admin/outfits/:id`).
- Guard deletes with `ensure_ceo(&admin)` (CEO-only).
- Do **not** create a second admin router — the existing `AdminContext` and throttle already apply.

### 5. Clients + docs

Add the mobile/admin calls, then update [03](./03-database-schema.md), [04](./04-backend-api.md), and the client doc.

## Recipe 2 — Add an Admin Page

1. **Types** — `apps/admin/src/lib/types.ts` (e.g. `OutfitRow`, `PaginatedResponse<T>`).
2. **API** — `apps/admin/src/lib/api.ts`:

```ts
export function getOutfits(
  token: string,
  params: { search?: string; page?: number; limit?: number },
) {
  return request<PaginatedResponse<OutfitRow>>(
    `/admin/outfits?${query(params)}`,
    { token },
  );
}
```

`request()` is the module-private helper in `api.ts`; it already handles auth headers, JSON, `ApiError`, and the `NEXT_PUBLIC_API_URL`/same-origin base. `query()` is the module-private query-string builder. Both are usable inside `api.ts`; export a wrapper rather than importing them elsewhere.

3. **Page** — `apps/admin/src/app/(dashboard)/outfits/page.tsx`:

```tsx
"use client";

export default function OutfitsPage() {
  const { token } = useAuth();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  // debounce searchInput → search (300 ms), reset page on search change
  // load with getOutfits; render TableLoader / EmptyState / ErrorNote
  return (
    <>
      <PageHeader title="Outfits" subtitle="…" />
      {/* Input, table, Pagination */}
    </>
  );
}
```

4. **Sidebar** — add `{ label: "Outfits", icon: "checkroom", path: "/outfits" }` to the items in `src/components/app-shell.tsx`. Icons are Material Symbol names.
5. **Role gating** — use `const { isCEO } = useAuth()` and hide destructive buttons for non-CEO; the backend still enforces it.
6. **Verify** — `check-types`, `lint`, `build`, then click through.

> Protected pages need no auth code: `(dashboard)/layout.tsx` already gates on `ready && isAuthenticated`.

## Recipe 3 — Add a Mobile Tab

1. **Component** — `apps/mobile/components/tabs/Outfits.tsx`. Use RN primitives, NativeWind `className`, shared `Switch`/`Button` from `@wear-next/ui-native` when useful.
2. **Tab type** — extend `activeTab` union in `app/dashboard.tsx`:

```ts
const [activeTab, setActiveTab] = useState<
  "home" | "wardrobe" | "calendar" | "ai" | "settings" | "outfits"
>("home");
```

3. **Render** — import the component and add it to the active-tab switch in `dashboard.tsx`, passing the props it needs.
4. **Navbar** — add an item to `components/layout/Navbar.tsx` (icon from `SharedIcons`/`@expo/vector-icons`).
5. **Data** — if the data is shared with other tabs, fetch in `dashboard.tsx` and pass down; if tab-local, fetch in the tab (Wardrobe/AI do this).
6. **Storage** — new keys must be namespaced and documented in [06](./06-mobile-app.md).
7. **Content globs** — only update `apps/mobile/tailwind.config.js` if you add a new source folder.

> `dashboard.tsx` is ~973 lines and prop-drills. Adding cross-tab state there is accepted but keep it minimal; prefer extracting a hook if the new state is independent.

## Recipe 4 — Add a Shared Zod Schema

1. Create `packages/shared/src/<area>/<area>.ts`:

```ts
import { z } from "zod";

export const outfitSchema = z.object({
  name: z.string().min(1),
  itemIds: z.array(z.number().int()),
});
export type OutfitInput = z.infer<typeof outfitSchema>;
```

2. Export it from `packages/shared/src/index.ts`.
3. Consume in mobile/admin:

```ts
import { outfitSchema } from "@wear-next/shared";
```

4. Backend consumption requires validation in the handler or a shared extractor — **none exists** today. If you add one, update [04](./04-backend-api.md) to remove the “no schema validation” caveat.

5. Add Vitest coverage in `packages/shared/tests/` (and prefer testing `src/auth/auth.ts`-style app-used schemas).

## Recipe 5 — Add a Web UI Component

1. `packages/ui/lib/components/<name>.tsx` — Radix primitive + CVA + `cn()` from `../utils`.
2. Export from `packages/ui/lib/index.ts`.
3. Use in admin via `import { X } from "@wear-next/ui"` (source alias, no build needed for dev).
4. `corepack pnpm --filter @wear-next/ui build` if a consumer needs `dist/ui.js` (mobile does **not** use this package).
5. Add any new CSS variables to `lib/main.css` and document them in [10](./10-ui-design-system.md).

Do not add web components to `packages/ui-native`.

## Recipe 6 — Add a Native UI Component

1. `packages/ui-native/src/components/<name>.tsx` using RN primitives + NativeWind.
2. Export from `packages/ui-native/src/index.ts`.
3. Import in mobile — the tsconfig alias and Metro `watchFolders` pick it up automatically.
4. Keep peer deps (`react`, `react-native`, `@expo/vector-icons`) satisfied; do not add web-only libraries.

## Recipe 7 — Change the AI Stylist

| Change                | Files                                                                                    |
| --------------------- | ---------------------------------------------------------------------------------------- |
| Prompt / tone / model | `apps/backend/src/routes/ai.rs`                                                          |
| Chat JSON contract    | `ai.rs` **and** `apps/mobile/components/tabs/AI.tsx` (reads `reply`, `recommendedItems`) |
| Weather blurb         | `ai.rs` **and** `apps/mobile/app/dashboard.tsx` (reads `reply`)                          |
| Vision taxonomy       | `ai.rs` prompt **and** `dashboard.tsx` dropdown option lists                             |
| New AI endpoint       | `routes/ai.rs` + `routes/mod.rs`, then the admin API client or mobile axios call         |

Keep the response shape stable (`{ reply, recommendedItems }`) or update every consumer in the same change. See [09](./09-ai-stylist.md).

## Recipe 8 — Change Auth / Roles

1. Backend: `src/auth/extractors.rs` (consumer/admin extraction), `src/routes/admin.rs` (role rules), `src/auth/jwt.rs` (claims).
2. Update the token payload only if you also update the extractors and the client types.
3. Admin UI: `isCEO` gating in `src/lib/auth.tsx` consumers.
4. Mobile: session shape in `app/login.tsx` + `api/axiosInstance.ts`.
5. **Do not** remove the `x-user-email` fallback without removing the mobile interceptor header simultaneously.
6. Update [08](./08-auth-and-security.md) and its caveat table.

## Cross-Cutting Checklist

Before opening a PR / declaring done:

- [ ] Schema changed → add a SQLx migration + run `db:migrate`; update `src/models/mod.rs`.
- [ ] New backend route → router merged in `routes/mod.rs`, `AuthUser`/`AdminContext` applied, ownership scoped.
- [ ] New admin page → sidebar entry + types + API + loading/empty/error states.
- [ ] New mobile tab → `activeTab` union + Navbar + props wired.
- [ ] Shared package export → `index.ts` updated and consumers import the workspace name.
- [ ] No web component imported into mobile or vice versa.
- [ ] Checks from [12](./12-testing-and-quality.md) pass.
- [ ] Docs updated per [14](./14-updating-the-context.md).

---

Last verified against: 2026-12-13 (working tree on `main`; existing route patterns in `apps/backend/src/{routes/mod.rs,routes/wardrobe.rs,routes/calendar_events.rs,routes/admin.rs,models/mod.rs,error.rs}`, admin page patterns in `apps/admin/src/app/(dashboard)/**` + `src/lib/{api,types}.ts`, mobile patterns in `apps/mobile/{app/dashboard.tsx,components/tabs/**,components/layout/Navbar.tsx}`, package barrels).

Update trigger:

- A recipe no longer matches the code (files renamed, patterns changed).
- A new cross-cutting concern appears (validation pipe, tests, CI).
