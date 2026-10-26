# Project guidance

## Prisma database changes
- Do not use `prisma db push` for this project.
- Every database schema change must ship with a committed Prisma migration under `apps/api/prisma/migrations/`; do not make an untracked database-only change.
- Keep `apps/api/prisma/schema.prisma` in sync with the migration SQL because Prisma Client generation and migration tooling use that schema. A schema change without its migration is incomplete, and a migration that conflicts with the schema is incomplete.
- Create migrations with `npm run db:migrate` during development, inspect and commit the generated migration, then apply committed migrations with `npm run prisma:migrate:deploy --workspace @medigo/api` (or `npm run db:setup` on a fresh local database).
- UI/API changes that do not alter stored data should not modify `schema.prisma` or add a migration.
