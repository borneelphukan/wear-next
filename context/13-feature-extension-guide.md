# 13 — Feature Extension Guide

End-to-end recipes for the changes you are most likely to make. Follow the layers in order: **schema → backend → shared type/schema (if any) → admin → mobile → docs**.

## Conventions to Copy

| Concern          | Convention                                                                             |
| ---------------- | -------------------------------------------------------------------------------------- |
| Backend module   | `<resource>/<resource>.module.ts` + `.controller.ts` + `.service.ts`                   |
| Ownership        | User resources scope every query with `req.user.sub`                                   |
| Admin access     | Add handlers to `AdminController` (already `AuthGuard` + `AdminGuard` + 30/min)        |
| Errors           | Throw Nest exceptions (`NotFoundException`, `ConflictException`, `ForbiddenException`) |
| Passwords        | Strip via `{ password: _password, ...rest }`                                           |
| Admin API client | Add a typed function in `apps/admin/src/lib/api.ts`                                    |
| Admin types      | Add interfaces in `apps/admin/src/lib/types.ts`                                        |
| Admin page       | `src/app/(dashboard)/<route>/page.tsx`, `"use client"`, use `AppShell` layout          |
| Mobile API       | Use `api/axiosInstance` (token + email headers are automatic)                          |
| Mobile state     | Add to `dashboard.tsx` only if shared across tabs; prefer local state                  |
| Docs             | Update the relevant numbered file + [14](./14-updating-the-context.md)                 |

---

## Recipe 1 — Add a Backend Resource (user-owned)

Example: “outfits”.

### 1. Schema

`apps/backend/prisma/schema.prisma`:

```prisma
model Outfit {
  id        Int      @id @default(autoincrement())
  userId    Int
  name      String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```

Add `outfits Outfit[]` to `User`, then:

```bash
corepack pnpm --filter backend exec prisma db push
corepack pnpm --filter backend exec prisma generate
```

### 2. Module files

`apps/backend/src/outfits/outfits.service.ts`:

```ts
@Injectable()
export class OutfitsService {
  constructor(private prisma: PrismaService) {}

  findAll(userId: number) {
    return this.prisma.outfit.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  }

  create(userId: number, data: { name: string }) {
    return this.prisma.outfit.create({ data: { ...data, userId } });
  }

  async remove(userId: number, id: number) {
    const found = await this.prisma.outfit.findFirst({ where: { id, userId } });
    if (!found) throw new NotFoundException("Outfit not found");
    return this.prisma.outfit.delete({ where: { id } });
  }
}
```

`outfits.controller.ts`:

```ts
@Controller("outfits")
@UseGuards(AuthGuard)
export class OutfitsController {
  constructor(private readonly outfits: OutfitsService) {}

  @Get()
  findAll(@Req() req: any) {
    return this.outfits.findAll(req.user.sub);
  }

  @Post()
  create(@Req() req: any, @Body() body: { name: string }) {
    return this.outfits.create(req.user.sub, body);
  }

  @Delete(":id")
  remove(@Req() req: any, @Param("id") id: string) {
    return this.outfits.remove(req.user.sub, Number(id));
  }
}
```

`outfits.module.ts` imports `PrismaModule`, provides service, declares controller.

### 3. Register

Add `OutfitsModule` to `app.module.ts` imports.

### 4. Admin (if staff must see/delete it)

- Add routes to `AdminController` (`GET /admin/outfits`, `DELETE /admin/outfits/:id`).
- Guard deletes with `assertCanDelete(adminId)` (CEO-only).
- Do **not** add a second controller — the existing guard/throttle already applies.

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

4. Backend consumption requires a validation pipe — **none exists**. If you add one, register it globally (`app.useGlobalPipes`) and update [04](./04-backend-api.md) to remove the “no validation” caveat.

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

| Change                | Files                                                                                            |
| --------------------- | ------------------------------------------------------------------------------------------------ |
| Prompt / tone / model | `apps/backend/src/ai/ai.service.ts`                                                              |
| Chat JSON contract    | `ai.service.ts` **and** `apps/mobile/components/tabs/AI.tsx` (reads `reply`, `recommendedItems`) |
| Weather blurb         | `ai.service.ts` **and** `apps/mobile/app/dashboard.tsx` (reads `reply`)                          |
| Vision taxonomy       | `ai.service.ts` prompt **and** `dashboard.tsx` dropdown option lists                             |
| New AI endpoint       | `ai.controller.ts`, `ai.module.ts`, `apps/admin/src/lib/api.ts` or mobile axios call             |

Keep the response shape stable (`{ reply, recommendedItems }`) or update every consumer in the same change. See [09](./09-ai-stylist.md).

## Recipe 8 — Change Auth / Roles

1. Backend: `src/auth/auth.guard.ts` (consumer), `src/admin/admin.guard.ts` (admin), `src/admin/admin.service.ts` (role rules).
2. Update the token payload only if you also update both guards and the client types.
3. Admin UI: `isCEO` gating in `src/lib/auth.tsx` consumers.
4. Mobile: session shape in `app/login.tsx` + `api/axiosInstance.ts`.
5. **Do not** remove the `x-user-email` fallback without removing the mobile interceptor header simultaneously.
6. Update [08](./08-auth-and-security.md) and its caveat table.

## Cross-Cutting Checklist

Before opening a PR / declaring done:

- [ ] Schema changed → `db push` + `generate` run.
- [ ] New backend route → module registered, guard applied, ownership scoped.
- [ ] New admin page → sidebar entry + types + API + loading/empty/error states.
- [ ] New mobile tab → `activeTab` union + Navbar + props wired.
- [ ] Shared package export → `index.ts` updated and consumers import the workspace name.
- [ ] No web component imported into mobile or vice versa.
- [ ] Checks from [12](./12-testing-and-quality.md) pass.
- [ ] Docs updated per [14](./14-updating-the-context.md).

---

Last verified against: 2026-12-02 (working tree on `main`; existing module patterns in `apps/backend/src/{wardrobe,calendar-events,admin}`, admin page patterns in `apps/admin/src/app/(dashboard)/**` + `src/lib/{api,types}.ts`, mobile patterns in `apps/mobile/{app/dashboard.tsx,components/tabs/**,components/layout/Navbar.tsx}`, package barrels).

Update trigger:

- A recipe no longer matches the code (files renamed, patterns changed).
- A new cross-cutting concern appears (validation pipe, tests, CI).
