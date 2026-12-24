# backend

Rust (Axum) reimplementation of the retired Nest.js API (formerly
`apps/backend`). It keeps the same routes, response shapes, JWT format and
PostgreSQL schema, and listens on port `4000` by default so `apps/mobile` and
`apps/admin` work unchanged.

## Requirements

- Rust (stable)
- PostgreSQL reachable via `DATABASE_URL` (the existing database, originally
  Prisma-managed)

## Environment

Create `apps/backend/.env` (mirrors the former Nest backend):

```dotenv
PORT=4000
DATABASE_URL=postgresql://user:password@localhost:5432/wear-next
JWT_SECRET=wearnextsupersecretjwtkey
OPENAI_API_KEY=sk-...
# Optional; defaults to https://api.openai.com/v1
OPENAI_BASE_URL=https://api.openai.com/v1
```

`JWT_SECRET` intentionally defaults to the Nest value so existing tokens remain
valid.

## Commands

Run from `apps/backend`:

| Command                                     | Description                                                   |
| ------------------------------------------- | ------------------------------------------------------------- |
| `cargo run`                                 | Start the server (applies migrations at boot)                 |
| `cargo run --bin migrate`                   | Apply migrations only                                         |
| `cargo run --bin seed`                      | Seed the default admin                                        |
| `cargo build --release`                     | Production build → `target/release/backend`                   |
| `cargo clippy --all-targets -- -D warnings` | Lint                                                          |
| `RUN_DB_TESTS=1 cargo test`                 | Full test suite (DB integration tests need the live database) |

The equivalent pnpm scripts are `dev`, `build`, `start`, `lint`, `test`,
`test:db`, `db:migrate`, `db:seed`, `bruno:generate` and `bruno:check`.

Tests are opt-in for database access: without `RUN_DB_TESTS=1` the integration
tests are skipped and only pure logic tests run. Integration tests create
disposable `@test.local` rows and clean them up.

## Bruno API collection

`../../bruno/` (the repository root) is a generated [Bruno](https://usebruno.com)
collection covering every route in the Axum router. Regenerate it after changing
routes:

```sh
cargo run --bin gen_bruno        # or: pnpm bruno:generate
cargo run --bin gen_bruno -- --check  # or: pnpm bruno:check
```

The `bruno_collection_is_up_to_date` test fails whenever the router and the
on-disk collection drift apart, so the collection tracks API changes. Open the
`bruno/` folder in Bruno; `baseUrl` is a collection variable set to
`http://localhost:4000`. Run an auth login request first; its post-response
script stores the JWT for the protected requests.

## Behavior notes

- Auth accepts a `Bearer` JWT, falling back to the `x-user-email` header used by
  the mobile app, matching Nest's `AuthGuard`.
- Errors use Nest's envelope: `{ statusCode, message, error? }`.
- Rate limiting mirrors `@nestjs/throttler`: 10 requests/minute per IP per
  handler, `5/min` for `/admin/auth/*`, `30/min` for other `/admin/*`.
  Responses over the limit are `429` with `Retry-After`.
