# 07 — Shared Packages

Three workspace packages, all `"private": true`, all resolved from source. No package is published.

| Package                | Path                 | Consumers                                       | Source entry   | Build                       |
| ---------------------- | -------------------- | ----------------------------------------------- | -------------- | --------------------------- |
| `@wear-next/shared`    | `packages/shared`    | mobile (admin/backend declare but don't import) | `src/index.ts` | `vite build` → `dist/`      |
| `@wear-next/ui`        | `packages/ui`        | admin                                           | `lib/index.ts` | `vite build` → `dist/ui.js` |
| `@wear-next/ui-native` | `packages/ui-native` | mobile                                          | `src/index.ts` | none (consumed as source)   |

> Naming trap: the web package's source lives in **`lib/`**, not `src/`. The native package uses `src/`.

## `@wear-next/shared`

### Package manifest (`packages/shared/package.json`)

```json
{
  "name": "@wear-next/shared",
  "main": "./src/index.ts",
  "module": "./src/index.ts",
  "types": "./src/index.ts",
  "exports": {
    ".": {
      "types": "./src/index.ts",
      "import": "./src/index.ts",
      "default": "./src/index.ts"
    }
  },
  "scripts": {
    "build": "vite build",
    "dev": "vite build --watch",
    "type-check": "tsc --noEmit",
    "lint": "pnpm eslint",
    "test": "vitest run"
  }
}
```

Dependencies: `zod ^3.22.4`, `zod-openapi ^5.4.1`. Dev: `vite`, `vite-plugin-dts`, `vitest`, `typescript`.

### Scope

The package contains **only the wear-next auth schemas**. The Graminate schema
families that originally came with the copied package have been removed.

| File               | Exports                                                        |
| ------------------ | -------------------------------------------------------------- |
| `src/auth/auth.ts` | `loginSchema`, `registerSchema`, `LoginInput`, `RegisterInput` |

> The backend declares `@wear-next/shared` but imports **nothing** from it. If you add shared schemas to backend validation, you must also wire a validation pipe (none exists today) — see [04](./04-backend-api.md).

### Tests

`packages/shared/tests/` — Vitest:

- `auth.spec.ts` — validates `loginSchema` / `registerSchema` (email format, minimum password length, required names, optional phone).
- `sample.spec.ts` — placeholder `1+1===2`.

Config `vitest.config.ts`: `environment: "node"`, `globals: true`, `include: ["tests/**/*.spec.ts"]`. Run with `corepack pnpm --filter @wear-next/shared test`.

## `@wear-next/ui` (web)

### Package manifest (`packages/ui/package.json`)

```json
{
  "name": "@wear-next/ui",
  "main": "./lib/index.ts",
  "module": "./lib/index.ts",
  "types": "./lib/index.ts",
  "exports": {
    ".": { "import": "./dist/ui.js", "development": "./lib/index.ts", "types": "./lib/index.ts" },
    "./lib/main.css": "./lib/main.css"
  },
  "scripts": { "build": "vite build", "dev": "vite build --watch", "lint": "pnpm eslint", ... }
}
```

- Vite library mode, ESM only, React/ReactDOM external.
- `lib/index.ts` re-exports every component and imports `./main.css`.
- `lib/main.css` is the source of the Tailwind 4 theme, CSS variables, Material Symbols import, and `@custom-variant dark`.

### How the admin consumes it

- TS alias in `apps/admin/tsconfig.json` → `../../packages/ui/lib/index.ts`.
- `next.config.ts` → `transpilePackages: ["@wear-next/ui"]`.
- `apps/admin/src/app/globals.css` → `@import "@wear-next/ui/lib/main.css";` plus `@source` globs so Tailwind scans admin classes.

> `@wear-next/ui` is for **web only**. Do not import it from React Native — use `@wear-next/ui-native`.

### Local component inventory (`packages/ui/lib/components/`)

| Category     | Files / exports                                                                                                                                                                                                                   |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Buttons      | `button.tsx` (`Button`, `buttonVariants`, `ButtonSkeleton`), `button-dropdown.tsx`                                                                                                                                                |
| Forms        | `input.tsx` (`Input`), `textarea.tsx`, `label.tsx`, `checkbox.tsx`, `radio-group.tsx`, `select.tsx`, `switch.tsx` (`Switch`), `toggle.tsx`, `toggle-group.tsx`, `datepicker.tsx`, `calendar.tsx`, `upload.tsx`, `tag-input.tsx`   |
| Layout       | `layout.tsx`, `card.tsx` (`Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent`, `CardFooter`), `sidebar.tsx` (`Sidebar`), `tabs.tsx`, `breadcrumb.tsx`, `stepper.tsx`, `skeleton.tsx`, `spinner.tsx` |
| Overlays     | `dialog.tsx`, `alert-dialog.tsx`, `popover.tsx`, `popup.tsx` (`Popup`), `dropdown.tsx`, `dropdownMenu.tsx`, `accordion.tsx`, `menubar.tsx`, `navigation-menu.tsx`                                                                 |
| Data display | `table.tsx`, `badge.tsx`, `avatar.tsx`, `searchbar.tsx`, `segmentedControl.tsx` (`SegmentedControl`)                                                                                                                              |
| Feedback     | `alert.tsx`, `spinner.tsx`, `skeleton.tsx`                                                                                                                                                                                        |
| Media        | `carousel.tsx`, `icon.tsx` (`Icon`), `calendar.tsx`                                                                                                                                                                               |
| Utilities    | `lib/utils.ts` (`cn`), `lib/hooks/useMobile.ts`, `lib/types.ts` (`CountryCode`)                                                                                                                                                   |

> `popover.tsx` is used internally by `datepicker` and `tag-input` but is **not exported** from `lib/index.ts`. Import it from its file path if needed, or add the export.

### Commonly used APIs (verified)

| Component          | Key props                                                                                                                                                                                     |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`           | `variant` (`primary`, `success`, `destructive`, `outline`, `secondary`, `ghost`, `link`, `home`), `size` (`md`, `sm`, `lg`, `icon`), `shape`, `isLoading`, `icon: { left?, right? }`, `label` |
| `Input`            | all `<input>` props + required `id`/`label`, `icon: { left?, right? }`, `hideLabel`, `hint`, `error`, `dropdown`, `countryCode`, `options`                                                    |
| `Switch`           | `id` (required), `label`, `hideLabel`, `hint`, `error`, `checked`, `defaultChecked`, `onChange(checked)`                                                                                      |
| `Sidebar`          | `items: SidebarItem[]`, `activePath`, `isOpen`, `isCollapsed`, `onToggleCollapse`, `onNavigate(path)`; `SidebarItem = { label, icon, path?, section?, basePath?, subItems? }`                 |
| `Popup`            | `isOpen`, `onClose`, `title`, `text`, `variant` (`success`/`error`/`info`/`warning`), `confirmButtonText`, `cancelButtonText`, `showCancelButton`, `onConfirm`                                |
| `SegmentedControl` | `options: { first, second }`, `defaultValue: "first"                                                                                                                                          | "second"`, plus Radix RadioGroup props |
| `Icon`             | `type` (Material Symbol name), `size` (`xs`…`lg` or number), `color`                                                                                                                          |

### Component conventions

- Built on **Radix UI** primitives + **CVA** variants + `cn()` (`clsx` + `tailwind-merge`).
- Styling is plain Tailwind 4; theme values come from CSS variables in `lib/main.css`.
- Add a new component: create `lib/components/<name>.tsx`, export from `lib/index.ts`, then `corepack pnpm --filter @wear-next/ui build` (or rely on admin's source alias).

## `@wear-next/ui-native` (mobile)

### Package manifest (`packages/ui-native/package.json`)

```json
{
  "name": "@wear-next/ui-native",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "peerDependencies": {
    "@expo/vector-icons": "^15.0.2",
    "react": "^18 || ^19",
    "react-dom": "^18 || ^19",
    "react-native": "0.81.5"
  },
  "dependencies": { "nativewind": "^4.2.3" }
}
```

No build script and no dist — mobile imports the TS source via its tsconfig path alias, and Metro watches the workspace root.

### Exports (`src/index.ts`)

`@wear-next/ui-native` mirrors the 40-component inventory from `@wear-next/ui`, implemented with React Native primitives + NativeWind.

| Group                 | Exports                                                                                                                                                                                         |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Core                  | `Icon`, `Button`, `Label`, `Layout`                                                                                                                                                             |
| Actions & inputs      | `Switch`, `Checkbox`, `RadioGroup`, `RadioGroupItem`, `Input`, `TextArea`, `TagInput`, `Select`, `SearchBar`, `DatePicker`, `Calendar`, `Upload`, `Dropdown`, `DropdownButton`, `DropdownMenu*` |
| Toggles & selection   | `Toggle`, `toggleVariants`, `ToggleGroup`, `ToggleGroupItem`, `SegmentedControl`, `Tabs`                                                                                                        |
| Feedback & status     | `Alert`, `Badge`, `Spinner`, `SpinnerCustom`, `Skeleton`, `TableSkeleton`, `ButtonSkeleton`, `AvatarSkeleton`, `KanbanCardSkeleton`, `ProfileSkeleton`, `Popup`                                 |
| Overlays & navigation | `Dialog*`, `AlertDialog*`, `Popover*`, `Menubar*`, `NavigationMenu*`, `Breadcrumb*`, `Sidebar`                                                                                                  |
| Content & layout      | `Card*`, `Avatar*`, `Accordion*`, `Carousel*`, `Stepper*`, `Table`                                                                                                                              |

`Icon` is a Material icon wrapper (`IconType`, `IconColor`, `IconSize`, `IconProps`). `Button` wraps `TouchableOpacity` with variants `primary/success/destructive/outline/secondary/ghost/link`, sizes, `isLoading`, `icon`, and `label`. `Switch` is used by mobile Settings for preference toggles.

`src/nativewind-env.d.ts` provides the NativeWind type reference.

### How mobile consumes it

- `apps/mobile/tsconfig.json` aliases `@wear-next/ui-native` → `../../packages/ui-native/src/index.ts`.
- `apps/mobile/tailwind.config.js` includes `../../packages/ui-native/src/**/*.{js,jsx,ts,tsx}` in `content`.
- `apps/mobile/metro.config.js` sets `watchFolders` to the workspace root so Metro rebuilds on package edits.

> Components in this package must use React Native primitives + NativeWind classes. Never copy web-only Radix components here.

## Adding a Shared Thing — Quick Rules

| Need                            | Put it in                                              | Then                                               |
| ------------------------------- | ------------------------------------------------------ | -------------------------------------------------- |
| Request/response Zod validation | `packages/shared/src/<area>`                           | export from `src/index.ts`; import in mobile/admin |
| Reusable web UI                 | `packages/ui/lib/components`                           | export from `lib/index.ts`; build/use in admin     |
| Reusable native UI              | `packages/ui-native/src/components`                    | export from `src/index.ts`; use in mobile          |
| A domain-only type              | The consuming app (`admin/src/lib/types.ts` or inline) | —                                                  |

---

Last verified against: 2026-12-13 (working tree on `main`; `packages/shared/{package.json,README.md,src/index.ts,src/auth/auth.ts,tests,vitest.config.ts}`, `packages/ui/{package.json,README.md,lib/index.ts,lib/main.css,lib/components/*}`, `packages/ui-native/{package.json,src/index.ts,src/components/*}`, `apps/admin/{tsconfig.json,next.config.ts,src/app/globals.css}`, `apps/mobile/{tsconfig.json,tailwind.config.js,metro.config.js}`). This file has no backend implementation detail; only the verification date was refreshed during the Rust backend migration.

Update trigger:

- A package export, entrypoint, script, or dependency changes.
- A component is added/removed from `packages/ui` or `packages/ui-native`.
- Shared schemas become used by the backend/admin.
