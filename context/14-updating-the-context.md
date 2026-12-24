# 14 — Updating the Context

These documents are part of the codebase. A change that alters behavior, structure, scripts, routes, schema, or conventions is **not complete** until the matching context file is updated.

## Rules

1. **Accuracy over volume.** Only document what the repository actually contains. If something is planned but not implemented, put it under “Known Limitations” or “What Does NOT Exist”.
2. **Update in the same change.** Treat doc edits like code edits; do not leave them for “later”.
3. **Keep the style.** Dense tables, short code blocks, `file/path` references, no marketing prose.
4. **Refresh the footer.** Every numbered file ends with:
   ```
   Last verified against: YYYY-MM-DD (working tree on `main`; <files inspected>).
   ```
   Change the date and the inspected-file list whenever you verify or edit that file.
5. **Cross-link, don’t duplicate.** Point to the owning doc (e.g. auth details live in [08](./08-auth-and-security.md); other docs link to it).
6. **Record caveats honestly.** Security gaps and “declared but unused” dependencies stay documented until they are fixed. Remove the row when fixed.
7. **Never invent features.** No website app, Redis, payments, CRM modules, CI, or Docker exist here. `packages/shared` contains only auth schemas — do not describe removed schema families.

## Change → Doc Map

| What changed                                              | Update                                                                                                   |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| App/package added, removed, renamed, or moved             | [README](./README.md), [01](./01-project-overview.md), [02](./02-architecture-and-monorepo-structure.md) |
| New port, script, env var, or package manager             | [01](./01-project-overview.md), [11](./11-development-workflows.md)                                      |
| SQLx migration/table/column/enum/index/cascade            | [03](./03-database-schema.md) (+ [04](./04-backend-api.md) if endpoints affected)                        |
| Route, extractor, throttle, response shape                | [04](./04-backend-api.md)                                                                                |
| Admin route, page, component, auth/session behavior       | [05](./05-admin-web-app.md)                                                                              |
| Mobile screen/tab, storage key, API call, weather/AI flow | [06](./06-mobile-app.md)                                                                                 |
| Shared schema/export, UI component added/removed          | [07](./07-shared-packages.md) (+ [10](./10-ui-design-system.md) for visuals)                             |
| Token, guard, role, password, storage, or security issue  | [08](./08-auth-and-security.md)                                                                          |
| AI model, prompt, endpoint, fallback, taxonomy            | [09](./09-ai-stylist.md)                                                                                 |
| Design token, CSS variable, component variant             | [10](./10-ui-design-system.md)                                                                           |
| Test suite, lint/build behavior, verification steps       | [12](./12-testing-and-quality.md)                                                                        |
| New reusable end-to-end pattern                           | [13](./13-feature-extension-guide.md)                                                                    |
| Doc added/renamed/removed                                 | [README](./README.md) index table                                                                        |

## Per-File “Last Verified” Inventory

Use this as the checklist for what each file covers; when you touch an area, re-read the relevant source files before editing the doc.

| Doc | Primary sources to re-inspect                                                                                                                             |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 01  | `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `.env` keys, `apps/*/package.json`, `apps/backend/{Cargo.toml,src/main.rs,src/bin/seed.rs}`          |
| 02  | `pnpm-workspace.yaml`, `turbo.json`, all `tsconfig.json`, `next.config.ts`, `metro.config.js`, directory tree, `apps/backend/src/routes/mod.rs`           |
| 03  | `apps/backend/migrations/*.sql`, `src/bin/{seed,migrate}.rs`, `src/{db.rs,models/mod.rs}`, `routes/admin.rs` role rules                                   |
| 04  | `apps/backend/src/main.rs`, `routes/mod.rs`, every `routes/*.rs`, `rate_limit.rs`, `error.rs`, `auth/{extractors,jwt,password}.rs`                        |
| 05  | `apps/admin/src/**`, `apps/admin/{next.config.ts,tsconfig.json,package.json}`, relevant `packages/ui` components                                          |
| 06  | `apps/mobile/app/**`, `api/axiosInstance.ts`, `components/**`, `{app.json,metro.config.js,babel.config.js,tailwind.config.js,global.css}`                 |
| 07  | Every `packages/*/package.json`, `packages/*/{src,lib}/index.ts`, shared tests, consumer `tsconfig`/metro/tailwind configs                                |
| 08  | `apps/backend/src/{auth/**,routes/{users,admin_auth,admin}.rs,rate_limit.rs}`, admin `lib/auth.tsx`, mobile `axiosInstance.ts` + `login.tsx`              |
| 09  | `apps/backend/src/routes/ai.rs`, mobile `components/tabs/AI.tsx`, `app/dashboard.tsx`, `apps/backend/.env` key presence                                   |
| 10  | `packages/ui/lib/{main.css,utils.ts,components/*}`, `packages/ui-native/src/**`, mobile tailwind/babel/metro configs, admin `globals.css`                 |
| 11  | Root + workspace `package.json`, `pnpm-workspace.yaml`, `.npmrc`, `.env` keys, `turbo.json`, `.gitignore`, `apps/backend/{Cargo.toml,migrations,src/bin}` |
| 12  | Workspace `package.json`s, lint configs, `next.config.ts`, `packages/shared/{vitest.config.ts,tests/*}`, `apps/backend/src/auth/password.rs`              |
| 13  | Existing patterns in backend routes/models, admin pages, mobile tabs, package barrels                                                                     |
| 14  | This file is meta; update when the doc set or process changes                                                                                             |

## Process

1. **Before coding:** read [01](./01-project-overview.md) and the doc for the area.
2. **While coding:** note every route, field, prop, script, or env var you add/remove.
3. **Before finishing:**
   - Re-read the affected docs.
   - Apply the change → doc map above.
   - Update the footer date + source list.
   - If a new doc is added, update the [README](./README.md) index and this file’s map.
4. **Verification:** run the checks in [12](./12-testing-and-quality.md); if the docs mention commands, make sure they still work.

## Adding a New Doc

1. Pick the next free number in `context/`.
2. Use the same structure: `# NN — Title`, tables/code, then the footer.
3. Add a row to the [README](./README.md) index with contents and “when to read”.
4. Add a row to the Change → Doc map and the source inventory above.
5. Link it from related docs (at least one inbound link).

## Renaming or Removing a Doc

1. Update every inbound link (`grep -r "NN-name" context/`).
2. Update the README index and the change map.
3. Never leave a dangling link — verify with:
   ```bash
   cd context
   grep -oE '\]\(\./[0-9a-z-]+\.md\)' *.md | sort -u
   ls [0-9]*.md README.md
   ```

## Accuracy Audit (periodic)

```bash
cd /Users/borneel/Development/wear-next

# Route drift
grep -rn '\.route(' apps/backend/src/routes

# Script drift
for p in apps/* packages/*; do node -e "const p=require('./$p/package.json'); console.log('$p', JSON.stringify(p.scripts||{}))"; done

# Schema drift
sed -n '1,240p' apps/backend/migrations/*.sql

# Package names / entrypoints
for p in packages/*; do node -e "const p=require('./$p/package.json'); console.log(p.name, p.main, p.module, p.types)"; done
```

Then diff the output against [02](./02-architecture-and-monorepo-structure.md), [03](./03-database-schema.md), [04](./04-backend-api.md), and [07](./07-shared-packages.md).

## Anti-Patterns

| Don’t                                                 | Do                                            |
| ----------------------------------------------------- | --------------------------------------------- |
| Paste entire source files                             | Summarize the contract and point to the path  |
| Describe the Angular admin as current                 | It was deleted; only the Next.js admin exists |
| Claim backend Zod validation exists                   | It does not; say so                           |
| List `Tooltip`/`Separator` as `@wear-next/ui` exports | They are absent; add the file first           |
| Say shared is wired into backend/admin                | They declare it but do not import it          |
| Update only the README index                          | Update the owning numbered doc + footer       |

---

Last verified against: 2026-12-13 (working tree on `main`; context set 01–14 + README, all workspace manifests, `apps/backend/{Cargo.toml,src/**,migrations/**}`, and the source paths listed in the inventory).

Update trigger:

- The doc set, numbering, or process changes.
- A new area of the codebase needs its own document.
