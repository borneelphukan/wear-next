# 10 — UI Design System

There are two UI systems, one per client platform:

| System               | Package                | Platform    | Styling baseline                                |
| -------------------- | ---------------------- | ----------- | ----------------------------------------------- |
| Web design system    | `@wear-next/ui`        | Admin (web) | Radix UI + Tailwind CSS 4 + CVA                 |
| Native design system | `@wear-next/ui-native` | Mobile (RN) | React Native + NativeWind 4 (Tailwind 3 syntax) |

They intentionally do not share components. Share **tokens/values mentally**, not code.

## Web — `@wear-next/ui`

### Styling foundation

`packages/ui/lib/main.css` is a Tailwind 4 entry:

```css
@import "tailwindcss";
@import "material-symbols/outlined.css";
@import "tw-animate-css";

@source "./components/**/*.tsx";
@custom-variant dark (.dark &);
```

- Dark mode is **class-based** (`.dark` ancestor), not `prefers-color-scheme`.
- Icons are **Material Symbols Outlined** rendered as `<i class="material-symbols-outlined">name</i>` via the `Icon` component. Icon names are Material Symbol ligatures (e.g. `dashboard`, `people`, `checkroom`, `calendar_today`, `settings`, `logout`, `chevron_left`).
- Fonts: the package ships `lib/assets/fonts/Geist[wght].woff2` and `Geist-Italic[wght].woff2`; `main.css` sets the body stack to `Inter, ui-sans-serif, system-ui, …` (Geist is present as an asset but not wired via `@font-face` in this file).
- Radius token: `--radius: 0.875rem`.

### Semantic CSS variables (`:root` / `.dark`)

| Variable           | Light                   | Dark                 | Role                        |
| ------------------ | ----------------------- | -------------------- | --------------------------- |
| `--background`     | `#f7f9fb`               | `#0c141d`            | Page background             |
| `--foreground`     | `#15202b`               | `#e8edf3`            | Body text                   |
| `--surface`        | `#ffffff`               | `#151f29`            | Cards / panels              |
| `--surface-raised` | `rgba(255,255,255,.92)` | `rgba(23,34,45,.94)` | Elevated surfaces           |
| `--surface-muted`  | `#eef3f8`               | `#1a2633`            | Table headers, muted blocks |
| `--surface-hover`  | `#e5edf5`               | `#233141`            | Row hover                   |
| `--border`         | `#d6e0eb`               | `#2b3b4d`            | Default borders             |
| `--border-strong`  | `#b9c7d7`               | `#40556c`            | Emphasized borders          |
| `--ring`           | `#0aa373`               | `#34d399`            | Focus ring                  |
| `--success`        | `#0aa373`               | `#34d399`            | Success                     |
| `--warning`        | `#d99a06`               | `#f2c14e`            | Warning                     |
| `--danger`         | `#d64545`               | `#f17575`            | Destructive                 |
| `--info`           | `#3d87d1`               | `#76b9f0`            | Info                        |

Admin pages use these directly, e.g. `bg-[var(--surface)]`, `border-[var(--border)]`, `hover:bg-[var(--surface-hover)]`.

### `@theme` palette

Tailwind 4 `@theme` maps the brand ramp. Notable values:

| Token                      | Value                    |
| -------------------------- | ------------------------ |
| `--color-green-200`        | `#00a674` (brand green)  |
| `--color-green-600`        | `#058762`                |
| `--color-blue-200`         | `#2f81c9`                |
| `--color-red-200`          | `#dc3d3d`                |
| `--color-yellow-200`       | `#f2b80d`                |
| `--color-dark`             | `#15202b`                |
| `--color-light`            | `#f8fafc`                |
| `--color-brand-green`      | `var(--color-green-200)` |
| `--color-brand-mute-green` | `var(--color-green-600)` |

`@theme inline` adds semantic aliases: `primary`, `primary-foreground`, `muted`, `muted-foreground`, `accent`, `accent-foreground`, `destructive`, `input`.

### Component architecture

- **Radix UI primitives** provide behavior/accessibility; local components add Tailwind styling.
- **CVA** (`class-variance-authority`) defines variants (`buttonVariants`, `segmentedControlItemVariants`, `iconVariants`).
- **`cn()`** (`lib/utils.ts`) merges classes via `clsx` + `tailwind-merge`.
- Components are copy-paste style (shadcn pattern), exported through `lib/index.ts`.

### Component inventory (local files)

```
lib/components/
accordion        alert            alert-dialog     avatar
badge            breadcrumb       button           button-dropdown
calendar         card             carousel         checkbox
datepicker       dialog           dropdown         dropdownMenu
icon             input            label            layout
menubar          navigation-menu  popover          popup
radio-group      searchbar        segmentedControl select
sidebar          skeleton         spinner          stepper
switch           table            tabs             tag-input
textarea         toggle           toggle-group     upload
```

Plus `hooks/useMobile.ts`, `types.ts` (`CountryCode`), `utils.ts` (`cn`), `assets/`.

> `README.md` lists the actual local component files. `popover.tsx` exists locally but is not re-exported from `lib/index.ts`.

### Commonly used variant APIs

| Component          | Variants / sizes                                                                                                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`           | `primary`, `success`, `destructive`, `outline`, `secondary`, `ghost`, `link`, `home`; sizes `md/sm/lg/icon`; shapes `default/circle`; `isLoading`; `icon {left,right}`; `label` |
| `Icon`             | `type` (Material Symbol), `size` `xs/sm/base/md/lg` or number, `color` `primary/secondary` or CSS color                                                                         |
| `Switch`           | controlled via `checked` + `onChange(checked)`; supports `label`, `hint`, `error`                                                                                               |
| `Input`            | `label` + `id` required; `icon {left,right}`, `hideLabel`, `hint`, `error`, dropdown config                                                                                     |
| `SegmentedControl` | exactly two options (`first`, `second`), `defaultValue` `"first"                                                                                                                | "second"` |
| `Popup`            | `variant` `success/error/info/warning`, optional cancel, `onConfirm`                                                                                                            |
| `Sidebar`          | fixed 60 px collapsed / 230 px expanded; items support sections/sub-items                                                                                                       |
| `Card`             | `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent`, `CardFooter`                                                                                 |

### How admin uses it

- `app-shell.tsx`: `Sidebar` + header + `Popup`.
- `login`: `SegmentedControl` + `Card` + `Input` + `Button`.
- lists: `Input` (search) + `Button`.
- settings: `Switch` + `Button`.
- everywhere: `Icon` for Material Symbols.

Admin-specific layout classes (not in the library) use CSS variables and `dark:` modifiers; see [05](./05-admin-web-app.md).

### Adding a web component

1. Create `packages/ui/lib/components/<name>.tsx` using Radix + CVA + `cn`.
2. Export from `packages/ui/lib/index.ts`.
3. Use it from admin via `@wear-next/ui` (source alias, no build required for dev).
4. Run `corepack pnpm --filter @wear-next/ui build` to update `dist/` if anything consumes the built entry.
5. Update this file and [07](./07-shared-packages.md).

## Native — `@wear-next/ui-native`

### Styling foundation

`apps/mobile/tailwind.config.js`:

```js
darkMode: "class",
content: ["./app/**", "./components/**", "../../packages/ui-native/src/**"],
presets: [require("nativewind/preset")],
```

Brand tokens (mobile):

| Token           | Value     | Usage              |
| --------------- | --------- | ------------------ |
| `brand`         | `#3182ce` | Primary blue       |
| `brand-soft`    | `#63b3ed` | Secondary blue     |
| `brand-light`   | `#ebf8ff` | Tinted background  |
| `brand-lighter` | `#bee3f8` | Borders/tints      |
| `surface`       | `#ffffff` | Card surface       |
| `bg`            | `#f8f7fc` | Page background    |
| `bg-dark`       | `#0c0c12` | Dark page          |
| `surface-dark`  | `#161623` | Dark card          |
| `text-muted`    | `#656475` | Secondary text     |
| `text-faint`    | `#8b8a9f` | Tertiary text      |
| `border`        | `#f0eff6` | Default border     |
| `border-brand`  | `#e3e1f5` | Brand border       |
| `light`         | `#f9fafb` | Light text on dark |
| `dark`          | `#111827` | Dark text on light |

Also defines `borderRadius` (`2xl` 16, `3xl` 24, `4xl` 32) and a full `gray-*`, `green-*`, `blue-*` etc. scale.

- `babel.config.js` uses `babel-preset-expo` with `jsxImportSource: "nativewind"` plus `nativewind/babel` and the reanimated plugin.
- `metro.config.js` wraps the config with `withNativeWind(config, { input: "./global.css" })` and keeps a single React/React Native instance.
- `global.css` holds the Tailwind directives; imported once in `app/_layout.tsx`.

### Native component inventory

The native package mirrors the 40 components in `@wear-next/ui`, built with React Native primitives + NativeWind.

| Group                 | Components                                                                                                                                                                    |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Core                  | `Button`, `Icon`, `Label`, `Layout`                                                                                                                                           |
| Actions & inputs      | `Switch`, `Checkbox`, `RadioGroup`, `Input`, `TextArea`, `TagInput`, `Select`, `SearchBar`, `DatePicker`, `Calendar`, `Upload`, `Dropdown`, `DropdownButton`, `DropdownMenu*` |
| Toggles & selection   | `Toggle`, `ToggleGroup`, `SegmentedControl`, `Tabs`                                                                                                                           |
| Feedback & status     | `Alert`, `Badge`, `Spinner`, `Skeleton`, `TableSkeleton`, `ButtonSkeleton`, `AvatarSkeleton`, `KanbanCardSkeleton`, `ProfileSkeleton`, `Popup`                                |
| Overlays & navigation | `Dialog*`, `AlertDialog*`, `Popover*`, `Menubar*`, `NavigationMenu*`, `Breadcrumb*`, `Sidebar`                                                                                |
| Content & layout      | `Card*`, `Avatar*`, `Accordion*`, `Carousel*`, `Stepper*`, `Table`                                                                                                            |

`Button` wraps `TouchableOpacity` with variants `primary/success/destructive/outline/secondary/ghost/link`, sizes `md/sm/lg/icon`, `isLoading`, `icon`, and `label`. `Switch` is controlled with `checked` + `onChange(checked)` (or uncontrolled with `defaultChecked`), plus `label`, `hint`, `error`, and `disabled`. `Icon` is a Material icon wrapper with `IconType`, `IconColor`, and `IconSize`.

Usage example:

```tsx
import { Switch } from "@wear-next/ui-native";

<Switch
  checked={darkMode}
  onChange={(v) => onPreferenceChange("darkMode", v)}
/>;
```

`Switch` is controlled with `checked` + `onChange(checked)` (or uncontrolled with `defaultChecked`). It also accepts `label`, `hideLabel`, `hint`, `error`, and `disabled` — not React Native's `value`/`onValueChange`.

### Native conventions

- Use React Native primitives (`View`, `Text`, `TouchableOpacity`, `TextInput`, `ScrollView`) — never DOM elements.
- Use `className` with NativeWind; dynamic colors that NativeWind cannot express are passed via `style`.
- Icons come from `@expo/vector-icons` (`MaterialIcons`) or `SharedIcons.tsx`, not Material Symbols.
- The dashboard also computes inline theme colors (`themeBg`, `themeSurface`, `themeText`, `themeBorder`) for the shell/sidebar.

### Adding a native component

1. Create `packages/ui-native/src/components/<name>.tsx`.
2. Export from `packages/ui-native/src/index.ts`.
3. Import in mobile; the tsconfig alias + Metro watchFolders pick it up automatically.
4. Add the path to `apps/mobile/tailwind.config.js` content only if a new folder is used.
5. Update this file and [07](./07-shared-packages.md).

## Cross-Platform Consistency Rules

- Brand color is **blue `#3182ce`** on mobile; admin primary actions are **green** (`--color-green-200` / `green-700` links). This is intentional — admin uses the web library's green brand.
- Use sentence case labels, not Title Case.
- Keep destructive actions red and confirm them (admin uses `window.confirm` / `Popup`; mobile uses `ConfirmationModal` or two-step modals).
- Empty/loading/error states are expected on every data screen.
- Prefer the shared component over bespoke markup, but do not force a web component into native.

---

Last verified against: 2026-12-13 (working tree on `main`; `packages/ui/lib/main.css`, `packages/ui/lib/components/*`, `packages/ui/lib/utils.ts`, `packages/ui/README.md`, `packages/ui-native/src/**`, `apps/mobile/tailwind.config.js`, `apps/mobile/babel.config.js`, `apps/mobile/metro.config.js`, `apps/admin/src/app/globals.css`). This file has no backend implementation detail; only the verification date was refreshed during the Rust backend migration.

Update trigger:

- A design token, CSS variable, Tailwind theme value, or component variant changes.
- A component is added/removed from either library.
- The admin/mobile visual language intentionally diverges further.
