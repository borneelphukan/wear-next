# Archived Prisma schema

These files are preserved for reference only. They came from the retired NestJS
backend (`apps/backend`), which was replaced by this Rust service.

- `schema.prisma` — the schema the Rust baseline migration
  (`migrations/0001_baseline.sql`) was mirrored from.
- `seed.ts` — the original seed script; `src/bin/seed.rs` is its Rust port.

The database is now managed by the SQL migrations in `migrations/` and the
`seed` binary. Nothing in this directory is compiled, run, or required to start
the service. Keep it as documentation when evolving the schema.
