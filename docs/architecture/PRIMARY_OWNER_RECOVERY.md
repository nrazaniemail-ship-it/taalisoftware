# Primary Owner and Bootstrap Recovery

## Purpose

Nejat has one protected Primary Owner identity independent of organization memberships. The canonical login identifier is `n.razaniemail@gmail.com`. Authentication remains delegated to Firebase; this recovery mechanism restores the internal Nejat account and its center-scoped role, but does not create or reset a Firebase password.

## Data model

Migration `0008_primary_owner.sql` adds `taali.platform_owner`, a singleton registry referencing `taali.users`. A foreign key prevents deletion of the registered owner. Database triggers prevent deletion or deactivation of the owner account, prevent changing its canonical username/email, protect the center-scoped `nejat_admin` grant from revocation/deletion, and prevent changing/deleting the singleton registry. The owner receives the existing `nejat_admin` role through `platform_role_assignments` with `scope_type='center'` and no scope ID.

The migration is additive. It must be reviewed and applied through the normal migration process only after database preflight, backup and explicit production approval. No production migration is part of this implementation.

## Bootstrap endpoint

`POST /api/v1/auth/owner/bootstrap`

Required header: `x-owner-bootstrap-secret`.

Required deployment configuration:
- `OWNER_BOOTSTRAP_ENABLED=true`
- `OWNER_BOOTSTRAP_SECRET`: at least 32 UTF-8 bytes, stored only in the deployment secret manager
- `OWNER_BOOTSTRAP_USERNAME`: defaults to `n.razaniemail@gmail.com`
- `OWNER_BOOTSTRAP_FULL_NAME`: optional display name

The endpoint is disabled unless explicitly enabled. It compares the secret using Node's constant-time comparison for equal-length values, has a process-local failed-attempt limit, serializes concurrent attempts with a PostgreSQL advisory transaction lock, and refuses to replace an already registered owner. If a matching internal account is already linked to an external identity, inactive, or ambiguous, bootstrap fails closed and requires manual reconciliation. It never accepts or stores a password.

Successful bootstrap creates or safely promotes the matching unlinked active internal account, grants the center-scoped `nejat_admin` role, and registers the singleton owner in one database transaction. The bootstrap secret is never returned or logged; the corresponding request header is redacted by the API logger.

## Recovery runbook

1. Confirm the production schema has migrations through `0008_primary_owner`; do not use bootstrap as a substitute for restoring missing tables or roles.
2. Confirm a tested database backup and review the current owner registry.
3. Generate a fresh high-entropy secret (at least 32 random bytes) and place it only in the Railway service secret manager.
4. Set `OWNER_BOOTSTRAP_ENABLED=true` only for the approved recovery window.
5. Call the endpoint over HTTPS with the secret header from a controlled operator environment. Do not paste the secret into chat, tickets, source files, browser JavaScript or CI logs.
6. Confirm the endpoint returns the expected owner ID and role; then immediately set `OWNER_BOOTSTRAP_ENABLED=false` and remove/rotate the bootstrap secret.
7. Provision or recover the Firebase account for the canonical email using Firebase's secure account-management process. The owner must use Firebase's normal sign-in and verified-email flow; bootstrap does not bypass Firebase.
8. Verify the owner can obtain a valid Firebase ID token, the API links the UID to the internal account, and center-scoped permissions work without organization membership.
9. Record the recovery event in the operational change log.

## Security limitations

- The failed-attempt limiter is process-local and is not a distributed rate limiter. It is defense in depth, not a production-wide abuse-control guarantee.
- The bootstrap endpoint is a high-impact recovery surface. Keep it disabled except during a controlled recovery window, use a unique high-entropy secret, rotate it after use, and restrict operational access to the secret manager.
- If the entire database/schema is lost, restore the database and apply the reviewed migrations first. Bootstrap cannot recreate the schema or baseline roles.
- If the Firebase identity itself is lost, Firebase account recovery/provisioning is still required. This mechanism only restores Nejat's internal owner record and grants.
- The existing application authorization layer now evaluates active center-scoped platform grants in addition to organization membership grants. A route that must support owner access without a tenant must use authorization guards appropriate to its scope; a TenantGuard-protected route still requires a valid organization membership.
