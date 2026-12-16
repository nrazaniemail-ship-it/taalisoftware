# Backend Workspace Compatibility Preflight v0.1

**Status:** Preflight complete; backend source transfer is not yet performed.
**Source:** `nrazaniemail-ship-it/taali-backend@main`
**Target baseline:** `migration/pnpm-workspace-experiment-v0.1`
**Preflight branch:** `migration/backend-workspace-preflight-v0.1`

## 1. Executive result

The existing Backend Starter is technically compatible with the selected pnpm workspace generation:

- Backend declares `pnpm@9.15.0`, the same package-manager version used by the Frontend workspace experiment.
- Backend uses pnpm lockfile format `9.0`, matching the generated Frontend workspace lockfile format.
- Both repositories use the same workspace globs: `apps/*` and `packages/*`.
- Backend currently has one API app and three workspace packages: `@taali/config`, `@taali/contracts`, and `@taali/database`.

This is a package-manager and workspace-structure compatibility result only. It is not approval of the Backend database model or migrations.

## 2. Source inventory

The Backend repository contains 65 tracked files in the inspected tree, including:

- NestJS 10 + Fastify API under `apps/api`.
- Shared packages under `packages/config`, `packages/contracts`, and `packages/database`.
- Six SQL migrations under `packages/database/migrations`.
- Drizzle schema and migration/check runners.
- PostgreSQL and Keycloak Docker Compose configuration.
- Keycloak realm import configuration.
- Backend CI and lockfile-bootstrap workflows.
- Persian architecture, CI, implementation-status, and validation documents.

The source repository remains unchanged and is retained as the migration source.

## 3. Required monorepo reconciliation

| Area | Frontend workspace experiment | Backend source | Required treatment |
|---|---|---|---|
| Package manager | pnpm 9.15.0 | pnpm 9.15.0 | Keep one root declaration |
| Lockfile | pnpm v9, Frontend importer | pnpm v9, Backend importers | Regenerate one combined lockfile |
| Workspace globs | `apps/*`, `packages/*` | `apps/*`, `packages/*` | Reuse existing root workspace |
| API app path | `apps/frontend` | `apps/api` | Map API to `apps/backend`; retain package name `@taali/api` unless separately approved |
| Shared packages | None yet | config/contracts/database | Add under root `packages/*` |
| Node engine | Root currently `>=22.12.0` | Backend root `>=20.0.0` | Retain stricter root minimum `>=22.12.0` |
| Root scripts | Frontend-focused | Backend recursive scripts and DB commands | Merge without replacing Frontend commands |
| pnpm overrides | None currently | `fastify: 4.29.1` | Preserve and test in combined resolution |
| TypeScript base | Frontend-local config | Root `tsconfig.base.json` | Add root config and verify both apps |
| ESLint | Frontend-local config | Backend root config | Reconcile config scope; do not silently change Frontend lint behavior |
| Docker/Keycloak | Not present | Backend services | Add as isolated infrastructure files and validate CI |

The current generated Frontend lockfile has only the root and `apps/frontend` importers. It does not yet include Backend dependencies. Its lockfile SHA-256 is:

`79f9185a22b406d6c5a273cda8d5ff4c3b288fd426b668e95ded8cb7b2cb2f97`

Both independent CI artifacts contain byte-identical `pnpm-lock.yaml` files. The archive ZIP digests differ because they are separate ZIP artifacts; the extracted lockfile bytes are identical.

## 4. Database and product-model gate

The Backend source documents its six migrations as a standalone, revised `Taali_DB_Design_v2` baseline. Its README explicitly warns against applying these migrations to a database with prior v1 migrations or operational data.

The original DDB-001 v1.3 decision text and full P0/DR details have not been recovered from the inspected repositories. Therefore:

- Do not execute or promote these migrations as the canonical EFQM data model.
- Do not change or infer any P0 or DR decision.
- Preserve the six migrations as source material until a schema-to-DDB-001 mapping is reviewed.
- Keep the migration runner and database integration tests isolated from any production or shared database.
- Any schema adaptation requires a separate reviewed decision and migration plan.

## 5. Proposed transfer layout

Subject to source-file review and the database gate above:

```text
apps/
  frontend/
  backend/                 # mapped from source apps/api
packages/
  config/
  contracts/
  database/
infra/
  keycloak/
docker-compose.yml
tsconfig.base.json
```

Source Backend historical documents should be preserved under `docs/migration/backend-source/` or an explicitly named architecture-source document. Existing canonical `README.md`, system architecture, and product decisions must not be overwritten.

## 6. Required combined validation

After the source snapshot is transferred on a separate branch:

1. Generate a unified pnpm lockfile with pnpm 9.15.0.
2. Run `pnpm install --frozen-lockfile` from the monorepo root.
3. Verify the Frontend npm lockfile remains unchanged until the migration is accepted.
4. Run Frontend typecheck, lint, unit/component tests, and production build.
5. Run Backend typecheck, lint, and unit tests.
6. Run PostgreSQL migration/schema checks only in an isolated CI database.
7. Run PostgreSQL and Keycloak integration tests in CI.
8. Review all source/target path changes and ensure no existing canonical documents or Frontend files were replaced.

## 7. Decision

**Proceed is permitted only for a non-destructive Backend source snapshot and technical validation.** The Backend schema and six migrations remain unapproved for canonical adoption until the DDB-001 mapping is available and reviewed.

No source repository has been deleted, archived, or modified. No Pull Request is merged by this preflight.
