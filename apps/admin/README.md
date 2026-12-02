# @wear-next/admin

The WearNext admin panel: a Next.js 15 App Router application that consumes the
shared React component library (`@wear-next/ui`).

## Pages

| Route          | Description                                     |
| -------------- | ----------------------------------------------- |
| `/login`       | Sign in or create the first admin account       |
| `/`            | Dashboard with platform stats and recent activity |
| `/users`       | Paginated, searchable user list                 |
| `/users/:id`   | User detail with wardrobe, events and devices   |
| `/wardrobe`    | Paginated wardrobe items plus aggregate stats   |
| `/events`      | Paginated calendar events plus aggregate stats  |
| `/settings`    | Appearance (dark mode), role and account deletion |

All routes except `/login` are protected by the client-side auth provider. The
session is stored in `localStorage` under the `admin_session` key.

## Development

```bash
# from the repository root
corepack pnpm --filter @wear-next/admin dev
```

The app runs on <http://localhost:3000>.

The NestJS backend is expected on <http://localhost:4000>. Requests to
`/admin/*` are proxied to it by `next.config.ts`, so the browser stays
same-origin (no CORS). Override the backend with:

```bash
BACKEND_URL=http://localhost:4000 corepack pnpm --filter @wear-next/admin dev
```

For a separately deployed backend, set the public API origin:

```bash
NEXT_PUBLIC_API_URL=https://api.example.com corepack pnpm --filter @wear-next/admin dev
```

## Scripts

| Script        | Description                     |
| ------------- | ------------------------------- |
| `dev`         | Start the Next.js dev server    |
| `build`       | Production build                |
| `start`       | Serve the production build      |
| `lint`        | Run ESLint                      |
| `check-types` | Run `tsc --noEmit`              |

## Implementation notes

- `src/lib/api.ts` is a small typed `fetch` wrapper around the admin endpoints.
- `src/lib/auth.tsx` holds the session context and applies the dark-mode class.
- `src/components/app-shell.tsx` uses `Sidebar`, `Button`, `Input`, `Popup`,
  `Card`, `Switch` and `Icon` from `@wear-next/ui`.
- Styling comes from Tailwind 4 via `@wear-next/ui/lib/main.css`, imported in
  `src/app/globals.css`.
