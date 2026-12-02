# @wear-next/ui

Shared **web** React component library for WearNext, built on Radix UI primitives, Tailwind CSS 4, and CVA. The React admin panel consumes it from source.

> This package is web-only. Do not import it from React Native — use `@wear-next/ui-native` instead.

## Package Info

| Item             | Value                                     |
| ---------------- | ----------------------------------------- |
| Name             | `@wear-next/ui`                           |
| Source entry     | `lib/index.ts`                            |
| Production entry | `dist/ui.js`                              |
| CSS entry        | `lib/main.css`                            |
| Build            | Vite library mode (ESM)                   |
| Styling          | Tailwind CSS 4 + CSS variables            |
| Icons            | Material Symbols via the `Icon` component |

## Usage

```tsx
import { Button, Card, Icon, Input, Sidebar } from "@wear-next/ui";
import "@wear-next/ui/lib/main.css";
```

The admin app aliases `@wear-next/ui` to `lib/index.ts` and imports the CSS from
`src/app/globals.css`.

## Components

There are 40 local component files in `lib/components/`:

### Form Inputs

`input`, `textarea`, `label`, `checkbox`, `radio-group`, `select`, `switch`,
`toggle`, `toggle-group`, `datepicker`, `calendar`, `upload`, `tag-input`

### Layout & Navigation

`layout`, `sidebar`, `tabs`, `breadcrumb`, `navigation-menu`, `menubar`,
`stepper`

### Overlays & Modals

`dialog`, `alert-dialog`, `popup`, `dropdown`, `dropdownMenu`,
`button-dropdown`, `accordion`, `popover`

> `popover.tsx` is used internally by `datepicker` and `tag-input`. It is not
> re-exported from `lib/index.ts`.

### Data Display & Feedback

`table`, `card`, `badge`, `avatar`, `skeleton`, `spinner`, `alert`,
`segmentedControl`, `searchbar`, `carousel`, `icon`

## Development

```bash
# from the repository root
corepack pnpm --filter @wear-next/ui build   # rebuild dist/
corepack pnpm --filter @wear-next/ui lint
```

Add a component:

1. Create `lib/components/<name>.tsx`.
2. Export it from `lib/index.ts` when it is part of the public API.
3. Use Radix primitives + CVA + the `cn()` helper from `lib/utils.ts`.
4. Add any new theme tokens to `lib/main.css`.

## Structure

```
lib/
├── components/       # 40 components
├── hooks/            # useMobile
├── assets/           # fonts + images
├── index.ts          # barrel exports
├── main.css          # Tailwind 4 entry, tokens, dark variant
├── types.ts          # shared types
├── utils.ts          # cn()
└── vite-env.d.ts     # Vite types
```
