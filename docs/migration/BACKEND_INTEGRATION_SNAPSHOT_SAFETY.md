# Backend Integration Snapshot v0.1 — Migration Safety

- Source repository: `nrazaniemail-ship-it/taali-backend`
- Source commit: `5e35885485c9fe791e607013cb5891dd61df9a78`
- Target baseline: `migration/pnpm-workspace-experiment-v0.1@fc0b340acd5b38d4dad31804b47efe04614e9cc5`
- Target branch: `migration/backend-integration-snapshot-v0.1`

## Scope

This is a non-destructive source snapshot. The API is mapped from `apps/api` to `apps/backend`. Shared packages are retained under `packages/config`, `packages/contracts`, and `packages/database`. Historical Backend documentation is preserved under `docs/migration/backend-source/`.

## Migration safety

The six SQL migration files are copied only as source material. No migration command, schema apply, or migration runner is executed in this integration CI. PostgreSQL database integration tests that require the migrated schema are explicitly skipped. Unit tests, API checks, Keycloak/OIDC integration, lint, typecheck, and builds remain in scope.

The skipped database checks are a known validation gap, not a pass. A separate disposable-database validation requires explicit authorization to apply migrations, which is not granted by this task.

## DDB-001 gate

The source database schema and migrations remain unapproved for canonical adoption. No P0 or DR decision is inferred or changed. A complete schema-to-DDB-001 mapping and product-owner approval are prerequisites for later schema adoption.

## Preservation

- Existing Frontend source and `apps/frontend/package-lock.json` are retained.
- Existing canonical README and product/architecture/decision documents are not replaced.
- Source repository remains unchanged.
- No Pull Request is merged.
