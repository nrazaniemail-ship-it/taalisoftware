---
name: taalisoftware-enterprise-architecture
description: Governs architecture, frontend design, modular development, security, testing, and incremental modernization of the Taalisoftware (Nejat) enterprise organizational excellence platform. Use whenever inspecting, designing, implementing, refactoring, testing, or reviewing code in the taalisoftware repository.
---

# Taalisoftware Enterprise Architecture Skill

## 1. Mission

Build and evolve **نجات (Taalisoftware)** as a reliable, secure, maintainable, Persian-first enterprise platform for organizational excellence based on the EFQM model.

This skill is an engineering contract for AI coding agents and human contributors. It defines how to make changes safely; it does not authorize changing product decisions, business rules, or approved requirements.

Primary goals:
- Preserve existing business capabilities and historical data.
- Establish clear module boundaries and predictable code organization.
- Deliver a consistent, accessible, responsive, Persian RTL user experience.
- Enforce authorization in the backend, not only in the UI.
- Make changes testable, observable, reversible, and documented.
- Modernize incrementally rather than rewriting the application wholesale.

## 2. Mandatory repository reconnaissance

Before proposing or making a change:

1. Read the repository `README.md`, relevant architecture and decision records, migration inventory, and module documentation.
2. Inspect the actual workspace manifests, lockfile, toolchain versions, scripts, and installed dependencies. Do not rely on this skill as proof that a package or version is installed.
3. Trace the target feature end-to-end: route, page, components, hooks, service/API calls, backend handler, domain logic, persistence, authorization, and tests.
4. Identify existing behavior and compatibility constraints. Search for callers, shared components, data contracts, and legacy routes before changing interfaces.
5. Establish a baseline by running the narrowest relevant tests and checks. Record existing failures separately from regressions.
6. Present a short impact plan for broad or risky changes before implementation.

If a required repository document or decision record is missing or contradictory, stop and report the gap. Do not invent an approved decision.

## 3. Architecture decisions and non-negotiable rules

### 3.1 Target architecture

Use a **Modular Monolith** for the business application, with explicit domain/module boundaries. Use a **feature-based frontend** and a shared design system. Keep deployment and operations simpler than a microservices architecture until measured scale, team ownership, or isolation requirements justify extraction.

### 3.2 Preserve the existing technology baseline unless a decision approves a change

The repository currently identifies this frontend baseline (verify live manifests before acting):
- React 19
- TypeScript
- Vite
- Refine
- Ant Design
- React Router
- TanStack Query
- pnpm workspaces

Do not migrate to Next.js, replace React, replace Refine, or introduce another UI framework merely for preference or fashion. Evaluate any proposed technology against existing versions, compatibility, operational cost, accessibility, RTL support, and measurable product needs. Document the decision before adoption.

### 3.3 Product and migration safety

- Never remove, archive, or overwrite a legacy repository or feature without explicit product-owner approval.
- Never perform a mechanical bulk migration of legacy code. Reconstruct behavior from source, tests, and approved requirements.
- Preserve approved decisions and P0 requirements. Escalate conflicts instead of silently changing them.
- Do not change scoring formulas, evaluation rules, workflow transitions, pricing, permissions, or data retention rules without explicit approval.
- Prefer additive, backward-compatible changes and staged migrations.

## 4. Frontend architecture

### 4.1 Responsibilities

- **React + TypeScript:** presentation and client-side application behavior.
- **Vite:** development and production build tooling.
- **Refine:** resource-oriented administration patterns where it fits the domain.
- **Ant Design:** shared component foundation; use consistent tokens and wrappers.
- **TanStack Query:** server-state fetching, caching, invalidation, and synchronization.
- **React Router:** route composition and navigation, consistent with the installed Refine bindings.
- **Zod (only if adopted and compatible):** runtime validation of external/user input and shared schemas. Avoid duplicating validation rules across layers.
- **ECharts (if adopted):** analytical visualization with accessible alternatives and clear data provenance.

Do not introduce a second competing state, routing, form, or component system without a documented need.

### 4.2 Recommended source organization

Adapt to the repository's existing structure incrementally. Do not move the entire codebase solely to match this example.

```text
apps/
  frontend/
    src/
      app/                 # bootstrap, providers, router, guards, layouts
      design-system/       # tokens, themes, shared UI primitives, RTL
      modules/
        organizations/
        identity/
        permissions/
        excellence-model/
        self-assessment/
        declarations/
        evaluations/
        evaluators/
        improvement/
        projects/
        documents/
        workflows/
        reports/
        notifications/
        settings/
      shared/              # API client, generic hooks, utilities, types
      assets/
      styles/
  backend/
    src/
      modules/
      infrastructure/
      common/
packages/
  shared/
  config/
docs/
  architecture/
  decisions/
  product/
  migration/
infra/
```

### 4.3 Feature module contract

A feature module owns its domain-specific UI and client behavior. A typical module may contain:

```text
modules/evaluations/
  components/
  pages/
  hooks/
  services/
  schemas/
  types/
  routes/
  tests/
  index.ts
```

Rules:
- Expose only intentional public APIs through `index.ts` when useful; avoid deep imports across modules.
- A module must not reach into another module's private implementation.
- Cross-module coordination belongs in application composition or an explicit application service, not hidden import cycles.
- Keep domain rules out of presentational components.
- Keep API transport details out of page components; use module services/hooks.
- Shared code must be genuinely generic. Do not move domain-specific code into `shared` merely to shorten imports.
- Avoid oversized components. Separate page composition, domain behavior, and reusable presentation.
- Keep route definitions and authorization requirements explicit and discoverable.

### 4.4 Application shell

Provide a consistent shell with:
- Brand and application identity.
- Organization and active context selector where applicable.
- Role-aware navigation (navigation visibility is not authorization).
- Breadcrumbs and page title/actions.
- Global search only when backed by a defined search contract.
- Notifications and task inbox.
- User/session menu.
- Responsive navigation and accessible keyboard behavior.

The shell must not encode business rules for individual modules.

## 5. Design system and user experience

### 5.1 Single source of truth

Create a Taalisoftware design system on top of Ant Design. Centralize:
- Color, typography, spacing, radius, elevation, and motion tokens.
- Semantic status colors and their meanings.
- Buttons, inputs, selects, date controls, dialogs, tables, empty states, alerts, and page headers.
- Form layout, validation presentation, loading, error, and success states.
- Light and dark themes, if both are supported by the product.

Do not apply one-off styles to solve a problem that should be fixed in a shared component or token. Do not mix multiple visual libraries on the same screen without an approved reason.

### 5.2 Persian-first and RTL

- Treat Persian RTL as a first-class layout requirement, not a final CSS patch.
- Set document direction and language correctly at the application boundary.
- Use logical CSS properties (`margin-inline`, `padding-inline`, `inset-inline`, etc.) rather than hard-coded left/right where practical.
- Verify icons, arrows, breadcrumbs, menus, tables, charts, dialogs, and keyboard navigation in RTL.
- Use a consistent Persian-capable font (for example Vazirmatn) only after confirming licensing, asset delivery, and repository conventions.
- Separate display formatting from stored values. Store timestamps in a timezone-aware, unambiguous format; format Persian calendar dates at the UI boundary.
- Never store localized digits or formatted date strings as canonical numeric/date values.

### 5.3 Responsive and accessible behavior

- Support desktop workflows first where the product is data-dense, while ensuring tablet and mobile usability for essential tasks.
- Meet WCAG 2.2 AA as the target: semantic controls, visible focus, contrast, keyboard access, labels, and meaningful error messages.
- Do not communicate status by color alone.
- Tables must have a usable narrow-screen strategy (responsive columns, horizontal scrolling with context, or an alternate card view).
- Provide loading, empty, error, permission-denied, and offline/connection states where relevant.

### 5.4 Enterprise data grids and forms

Standardize sorting, filtering, pagination, column visibility, density, export, and saved views where the use case requires them. Define server-side behavior for large datasets; do not fetch unbounded records into the browser.

Forms must have explicit validation, dirty-state handling, save/cancel behavior, duplicate-submit protection, and clear success/failure feedback. Draft/autosave behavior must be deliberate and documented, not implicit.

## 6. Backend and domain architecture

Use a Modular Monolith with domain-oriented modules. A backend module should own its business rules, application use cases, persistence interfaces/adapters, and API contract.

Suggested module areas (confirm against the actual product scope):
- Identity and sessions
- Organizations and memberships
- Users, roles, permissions, and policies
- Excellence model and versioning
- Self-assessment and declarations
- Evaluation assignments and evaluator workspaces
- Consensus and final results
- Improvement plans and projects
- Documents and evidence
- Workflow and task management
- Reporting and analytics
- Notifications and audit

Rules:
- Keep business rules independent from HTTP handlers and database implementation.
- Validate input at trust boundaries; enforce domain invariants in the domain/application layer.
- Use transactions for multi-record business operations that must succeed or fail together.
- Use explicit API contracts and consistent error shapes.
- Make long-running tasks asynchronous through a worker/queue only when required; make retries idempotent.
- Do not introduce microservices without an architecture decision supported by operational or organizational evidence.

## 7. Data, tenancy, and historical integrity

PostgreSQL is the recommended relational system, subject to the backend's actual implementation and approved decisions.

- Define and enforce tenant/organization isolation at the backend and database access layers.
- Never rely on a client-supplied organization ID as proof of access.
- Model memberships and scoped roles explicitly; a person may have different roles in different organizations or contexts.
- Use migrations that are reviewed, repeatable, and safe for existing data.
- Prefer expand-and-contract migrations: add compatible schema, backfill, switch reads/writes, then remove obsolete schema only after verification and approval.
- Use soft deletion only where product/legal retention rules require it; do not use it as a substitute for a retention policy.
- Record audit events for sensitive operations with actor, timestamp, target, action, and relevant before/after metadata, avoiding secrets and unnecessary personal data.
- Preserve historical evaluation snapshots. A new excellence-model version must not silently recalculate or mutate past results.
- Define backup, restore, retention, and disaster-recovery expectations before production-critical data changes.

## 8. Authorization and security

Use a combination of role-based access control (RBAC) and attribute/context-based policies (ABAC) where required.

- Enforce authorization on every protected backend operation and resource query.
- Frontend route guards and hidden controls are usability features only; they are not security boundaries.
- Scope access by organization, role, assignment, ownership, workflow state, and other approved context attributes.
- Deny by default; grant the minimum required permission.
- Prevent insecure direct object references by checking access to the requested resource, not merely its identifier.
- Protect document downloads and exports with the same authorization rules as on-screen data.
- Do not log passwords, tokens, secrets, or sensitive document contents.
- Use secure session handling, CSRF protections where applicable, rate limiting, input validation, and safe file-upload controls.
- Add security tests for cross-organization access and role/scope boundaries.

## 9. Workflow and business process rules

Workflow definitions should be explicit and configurable only to the degree required by approved product needs.

A workflow transition must define:
- Current state and permitted next state(s).
- Actor permission and applicable scope.
- Required data/evidence and validation.
- Side effects (notifications, assignments, audit events).
- Whether the transition is reversible and under what authority.
- Timeout/escalation behavior, if applicable.

Do not implement workflow state transitions as scattered frontend conditionals. The backend is authoritative. Record transition history and make retry behavior safe.

## 10. API and integration standards

- Define stable, documented API contracts. Prefer generated or shared types only when they remain synchronized with the source contract.
- Use consistent pagination, filtering, sorting, validation errors, and authorization errors.
- Avoid leaking database entities directly as public API contracts.
- Version breaking API changes and provide a migration path for consumers.
- Treat imported files and external integrations as untrusted input.
- Use idempotency keys for operations where client retries could create duplicate business effects.

## 11. Testing and quality gates

Every change must include tests appropriate to its risk.

Frontend:
- Unit tests for utilities, hooks, schemas, and domain-adjacent UI behavior.
- Component tests for forms, tables, dialogs, permission states, and accessibility-critical interactions.
- End-to-end tests for critical user journeys.

Backend:
- Unit tests for domain rules and workflow transitions.
- Integration tests for persistence, transactions, API validation, and authorization.
- Security tests for tenant isolation and object-level permissions.

Minimum checks before completing a change (use actual repository scripts):
1. Type checking.
2. Linting and formatting checks where configured.
3. Relevant unit/component tests.
4. Relevant integration tests.
5. Production build.
6. Critical end-to-end tests for affected journeys.

Do not claim tests passed unless they were actually run. Report commands, outcomes, and known pre-existing failures. Avoid snapshot-only tests for business-critical behavior.

## 12. Observability and operations

- Use structured logs with correlation/request IDs.
- Capture frontend errors and backend exceptions with appropriate privacy controls.
- Monitor API latency, error rates, queue health, database health, and critical workflow failures.
- Add health/readiness checks where the deployment platform supports them.
- Keep secrets in the deployment secret manager/environment, never in source control.
- Document deployment, rollback, migration, backup, and restore procedures.

## 13. Incremental modernization workflow

For each modernization task:

1. **Discover:** inspect existing code, behavior, dependencies, and decisions.
2. **Baseline:** run relevant tests/build and record current state.
3. **Specify:** describe desired behavior, boundaries, risks, and acceptance criteria.
4. **Design:** choose the smallest architecture change that satisfies the requirement.
5. **Implement:** make a narrow, reversible change; avoid unrelated cleanup.
6. **Verify:** run tests, typecheck, lint, build, and security checks relevant to the change.
7. **Document:** update module docs, architecture decisions, and migration notes when needed.
8. **Summarize:** list changed files, behavior changes, checks run, unresolved risks, and rollback considerations.

For broad refactors, split work into independently reviewable steps. Keep old and new paths compatible during migration where feasible.

## 14. Definition of done

A change is complete only when:
- It meets an explicit requirement and acceptance criteria.
- It respects approved product and architecture decisions.
- It preserves existing behavior unless a change is approved.
- Module boundaries and access rules remain intact.
- UI is consistent with the design system and works in Persian RTL.
- Loading, empty, error, and unauthorized states are handled where relevant.
- Tests and quality gates have been run and reported truthfully.
- Data migrations are safe and have a rollback/recovery plan where appropriate.
- Documentation is updated when architecture, contracts, workflows, or operations change.

## 15. Prohibited shortcuts

Do not:
- Rewrite the application or migrate frameworks without an approved decision.
- Add dependencies without checking existing capabilities and compatibility.
- bypass Refine/React Router conventions with a second routing system.
- duplicate server state in ad-hoc global state stores.
- put business rules or authorization decisions only in React components.
- query or mutate another module's tables directly without an explicit contract.
- use unbounded list endpoints or load entire datasets for client-side filtering.
- change historical scores or evaluation records as a side effect of model updates.
- weaken tests, lint rules, type safety, or security controls to make a build pass.
- silently change approved workflow, scoring, or permission behavior.

## 16. Required response format for coding agents

When reporting work in this repository, provide:
1. **Assessment:** what was inspected and what was found.
2. **Plan:** proposed change and affected modules.
3. **Implementation:** files and behavior changed.
4. **Verification:** exact checks run and results.
5. **Risks:** migration, compatibility, security, or operational concerns.
6. **Next step:** one concrete recommended action.

Be explicit about anything not inspected, not implemented, or not tested. Never imply repository changes were pushed or deployed unless the corresponding action succeeded.
