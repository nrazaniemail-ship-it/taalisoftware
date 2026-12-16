# Backend Workspace Integration Preflight v0.2

## Status

Technical preflight only. No Backend source, database schema, migrations, secrets, or runtime configuration are transferred or activated by this change. No DDB-001, P0, or DR decision is modified.

## Validated Frontend pnpm workspace

- Branch: `migration/pnpm-workspace-experiment-v0.1`
- Commit: `fc0b340acd5b38d4dad31804b47efe04614e9cc5`
- Package manager: pnpm 9.15.0
- Lockfile format: pnpm v9
- Root workspace globs: `apps/*`, `packages/*`
- Current lockfile importers: root and `apps/frontend`
- Both push run `49913481268` and pull_request run `49913490438` completed successfully on this exact commit.
- Both jobs passed committed-lockfile verification, frozen install, npm-lockfile integrity check, typecheck, lint, all 23 unit/component tests, and production build.
- The frontend `apps/frontend/package-lock.json` remains present and unchanged.

## Backend source verification

- Source: `nrazaniemail-ship-it/taali-backend@main`
- Inspected source commit: `5e35885485c9fe791e607013cb5891dd61df9a78`
- Latest push CI for that commit: run `49819553449`, conclusion `success`
- Backend package manager: pnpm 9.15.0
- Backend lockfile format: pnpm v9
- Workspace packages: `apps/api`, `packages/config`, `packages/contracts`, `packages/database`
- Backend root override: `fastify: 4.29.1`
- Backend root Node engine: `>=20.0.0`; canonical workspace currently requires `>=22.12.0`.

## Integration requirements

1. Keep the existing canonical workspace globs; map source `apps/api` to `apps/backend` while retaining the package identity `@taali/api` unless separately approved.
2. Transfer `packages/config`, `packages/contracts`, and `packages/database` as source packages.
3. Reconcile root scripts, TypeScript configuration, ESLint configuration, Docker Compose, Keycloak configuration, and the Fastify override without overwriting Frontend behavior.
4. Do not concatenate or copy either lockfile over the other. Regenerate one root lockfile with pnpm 9.15.0 from the combined manifests, then pass `pnpm install --frozen-lockfile`.
5. Preserve `apps/frontend/package-lock.json` until the combined migration is separately accepted.
6. Extend canonical CI to retain Backend typecheck, lint, unit tests, isolated PostgreSQL migration/schema checks, PostgreSQL integration tests, Keycloak readiness, and OIDC integration tests.
7. Do not run Backend migrations against production, shared, or otherwise non-disposable databases.

## DDB-001 / schema gate

The six Backend SQL migrations are a standalone source baseline and are not canonical-approved merely because Backend CI passes. The full DDB-001 v1.3 text and complete P0/DR details have not been recovered in the inspected repositories. Keep the migrations as source material and do not promote, execute, or adapt them as the canonical EFQM model until a schema-to-DDB-001 mapping is reviewed and approved by the product owner.

## Next implementation gate

A separate branch may now be used for a non-destructive Backend source snapshot and combined technical CI. That work must preserve all existing canonical documents and Frontend files, retain the source repository, and keep the database model/migrations explicitly unapproved pending the DDB-001 mapping.

No PR is to be merged as part of this preflight.
