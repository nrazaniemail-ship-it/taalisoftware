# Frontend Snapshot v0.1 — manifest

## Destination
- Repository: nrazaniemail-ship-it/taalisoftware
- Branch: migration/frontend-snapshot-v0.1
- Base: develop at d7998b711386d074b7bb7e1b6354c6642c4dbcdb
- Application root: apps/frontend

## Source provenance
- Frontend develop: 9e3f273d918ae06f023b11558ad3b9210f262e5f
- UI refinement: feature/ui-refinement-v0.2 at 441293083534f467129614f3be3cb1c357ba9d5d
- Organization details: feature/organization-details-preview at 1d9bf10eb9a2dee9261f4097b3e92e4881a7685c
- UI refinement supplies the newer dashboard, projects, shared layout, styles, common components, Persian search, recovery state, accessibility and responsive review baseline.
- Organization details supplies the show page, route, row navigation, organization-aware breadcrumb and active navigation.
- The older Dashboard/Projects from the organization branch are intentionally not overlaid.

## Integration choices
- Combined App route and Refine resource for /organizations/:id.
- Layout retains UI refinement accessibility and account label while adding detail-aware breadcrumbs and active menu state.
- Organization list retains Persian normalization and empty-state recovery while adding keyboard/pointer row navigation.
- Combined tests cover shell accessibility, detail navigation, table semantics, search, responsive columns and recovery.
- Responsive browser review covers 4 routes × 5 viewports plus the no-results state at 5 viewports (25 screenshots expected).
- npm package-lock is preserved inside apps/frontend for this isolated snapshot. Root pnpm workspace conversion is deferred to a separate tested step.
- Frontend CI is moved to the repository root and runs commands in apps/frontend.

## Validation
- Source Frontend Run #90 succeeded at source commit 1d9bf10eb9a2dee9261f4097b3e92e4881a7685c.
- This combined snapshot has not yet been validated in the canonical repository; its CI run is the acceptance gate.
- No Backend code, Schema or Migration is included. Mock data remains mock data.

## Guardrails
- Source branches and source PRs remain unchanged and open/Draft.
- No PR is merged by this operation.
- No DDB-001 decision is changed.
