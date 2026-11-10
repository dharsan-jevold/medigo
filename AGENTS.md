# Project Guidance

## Prisma Database Changes

Follow these rules strictly whenever working with the Medigo database.

### 1. Never Use `prisma db push`

- Do not use `prisma db push` under any circumstances.
- Never bypass the migration system.
- Do not make database schema changes directly without creating a corresponding migration.

### 2. Schema and Migration Synchronization

Whenever a database schema change is required:

- Update `apps/api/prisma/schema.prisma`.
- Generate a Prisma migration under `apps/api/prisma/migrations/`.
- Ensure the migration SQL correctly represents the schema changes.
- Verify that the migration and `schema.prisma` are consistent.
- Ensure the generated migration is included in the project changes and committed to Git.

A schema change without a migration is incomplete. A migration that conflicts with the Prisma schema is also incomplete.

### 3. Required Migration Workflow

During development, use:

`npm run db:migrate`

After generating the migration:

1. Inspect the generated migration SQL.
2. Verify that it contains the expected database changes.
3. Check for unintended destructive operations.
4. Ensure Prisma Client is generated correctly.
5. Verify that the application works with the updated schema.

Apply committed migrations using:

`npm run prisma:migrate:deploy --workspace @medigo/api`

For a fresh local database, use:

`npm run db:setup`

Never replace this workflow with `prisma db push`.

### 4. Avoid Unnecessary Database Changes

- Do not modify `schema.prisma` unless the requested task genuinely requires a database schema change.
- UI-only changes must never modify Prisma schema files.
- API changes that do not alter stored data must not create unnecessary migrations.
- Do not generate empty or unnecessary migrations.
- Do not modify existing committed migrations to implement new changes. Create a new migration instead.

### 5. Before Completing Any Task

Verify the following:

- [ ] Only necessary files were modified.
- [ ] No unauthorized database schema changes were introduced.
- [ ] Every schema change has a corresponding migration.
- [ ] Migration SQL and Prisma schema are synchronized.
- [ ] No `prisma db push` command was executed.
- [ ] Relevant Prisma Client generation and application checks were completed.

**Important:** Always prioritize minimal, targeted changes. Never introduce database modifications, migrations, or unrelated refactoring when they are not required by the requested task.
