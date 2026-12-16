# Backend Workspace Integration Readiness — v0.1

## Status

Read-only compatibility assessment performed after both pnpm 9.15.0 frontend workspace CI runs completed successfully.

This document is a preparation gate, not approval to migrate backend code, database schema, or migrations. No backend source, schema, migration, or DDB-001 decision is changed by this assessment.

## Evidence reviewed

- Canonical repository: `nrazaniemail-ship-it/taalisoftware`
- Frontend workspace experiment head: `fc0b340acd5b38d4dad31804b47efe04614e9cc5`
- Frontend pnpm lockfile blob: `d2e9f6d116d97ae07b1e610b6f3cd59a40f580ac`
- Backend source repository: `nrazaniemail-ship-it/taali-backend`, branch `main`
- Backend root package manifest blob: `bfe06ea127e1a0f686646ad9b3512ea1b1b1792c`
- Backend workspace manifest blob: `3ff5faaaf5f139c707e338e7e89e51606e9e0ace`
- Backend lockfile blob: `277ff207501cb6ad349906d7965a990133753185`

## Compatibility findings

### Compatible foundations

1. Both frontend experiment and backend starter declare `pnpm@9.15.0`.
2. Both workspace manifests use the same package globs: `apps/*` and `packages/*`.
3. Both lockfiles use pnpm lockfile format `9.0`.
4. The frontend workspace has a committed lockfile and passed frozen installation in both push and pull-request CI.
5. The backend starter has its own committed lockfile and its CI also uses pnpm 9.15.0 with `pnpm install --frozen-lockfile`.
6. Backend packages currently identified are `apps/api`, `packages/config`, `packages/contracts`, and `packages/database`.
7. The backend root requires Node `>=20.0.0`; the frontend requires `^20.19.0 || >=22.12.0`. A unified root engine of `>=22.12.0` is compatible with both declarations, and the backend CI already uses Node 22.

### Integration work still required

1. The frontend lockfile currently contains only the root importer and `apps/frontend`. It does not yet include backend workspace importers.
2. The backend lockfile contains root, `apps/api`, and the three backend package importers. Its dependency graph must be reconciled with the frontend graph by regenerating one root lockfile in the combined workspace; do not concatenate lockfiles manually.
3. The backend root manifest defines a pnpm override pinning `fastify` to `4.29.1`. The current frontend experiment root manifest does not include that override. Preserve and review this override during the combined lockfile generation.
4. Root scripts must be redesigned for the combined workspace. Backend currently uses recursive build/lint/test/typecheck scripts, while the frontend experiment scripts filter only `taali-frontend`. Avoid accidental execution-order or missing-script assumptions.
5. Backend CI has additional integration gates absent from the frontend experiment: PostgreSQL and Keycloak services, database migration execution, schema verification, PostgreSQL integration tests, and OIDC integration tests. These must remain represented in the combined CI.
6. Existing backend migrations and schema have not been compared against the full approved DDB-001 text, which remains unavailable in the reviewed repositories. Therefore this readiness assessment does not authorize importing or modifying migrations as if they were confirmed compliant.

## Required next experiment

Create a separate backend-integration experiment branch from the validated frontend workspace branch. Transfer backend source and package manifests without changing their business logic, database schema, or migration files. Regenerate the unified pnpm lockfile with pnpm 9.15.0, retaining the Fastify override, then validate in CI:

- frozen workspace install;
- frontend typecheck, lint, unit/component tests, and production build;
- backend build, typecheck, lint, and unit tests;
- PostgreSQL migration and schema checks in the backend CI environment;
- PostgreSQL and Keycloak integration tests;
- preservation of the original frontend npm lockfile during the experiment.

Do not merge this readiness document or any experiment PR without explicit product-owner approval. Do not remove or archive source repositories.

## Decision

**pnpm 9.15.0 is technically validated for the frontend workspace and is a viable candidate for a combined workspace.** The combined frontend/backend workspace is not yet validated. Proceed only through a separate, reversible integration experiment and retain the current source repositories and migration history unchanged.
