# @wear-next/shared

Shared Zod schemas and types for the WearNext monorepo.

The package currently contains the WearNext auth schemas used by the mobile app:

| Export                         | Purpose                                                 |
| ------------------------------ | ------------------------------------------------------- |
| `loginSchema`                  | Email + password login validation                       |
| `registerSchema`               | Login fields plus first name, last name, optional phone |
| `LoginInput` / `RegisterInput` | Inferred TypeScript types                               |

## Usage

```ts
import { loginSchema, registerSchema } from "@wear-next/shared";
```

The package is consumed from source (`src/index.ts`) inside the workspace, so no
build step is required for local development. `pnpm build` still produces the
Vite library output for external consumption.

## Tests

```bash
corepack pnpm --filter @wear-next/shared test
```

Vitest covers the auth schemas in `tests/auth.spec.ts`.
