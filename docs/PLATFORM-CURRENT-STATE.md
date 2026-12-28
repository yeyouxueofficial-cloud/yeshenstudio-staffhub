# Platform Current-State Inventory

Status: Read-only inventory of the current `main` baseline at 2026-11-30
Purpose: Establish a factual implementation baseline before tenant-platform code changes.

## 1. Repository and release baseline

- Repository: `yeyouxueofficial-cloud/yeshenstudio-staffhub`
- Default branch: `main`
- Product package: `nightgod-staff-hub`
- Current package / Worker version: `0.5.0`
- Current release milestone documented in README: `v0.5.0 — 協作工作平台里程碑`
- Main runtime: Cloudflare Worker + D1 + static assets.
- Current Worker entry point: `src/index.js`
- Current browser application entry point: `public/app.js`
- Current D1 database binding: `DB` → `nightgod-staff-db`
- Preview has a separate D1 binding: `staffhub-preview-db`.

Version governance note: the earlier `docs/VERSION_AUDIT.md` records the historic correction to `v0.4.118`; the current README and deployment configuration subsequently identify `v0.5.0` as the collaboration-workspace milestone. The current `0.5.0` is therefore not to be treated as an obsolete version merely because the earlier audit stopped at `0.4.118`. Future version decisions must be based on the actual release contents and deployment evidence.

## 2. Current application shape

The application is a working single-community Staff Hub, not yet a multi-organization platform.

Observed implementation characteristics:
- `src/index.js` is approximately 164 KB and contains request handling, authentication/session handling, Discord integration, D1 access, business workflows, audit and response instrumentation in one large entry module.
- `public/app.js` is approximately 227 KB and contains navigation, locale handling, dashboard rendering, caching, analytics, tasks, announcements, calendar, notifications, search, and other UI logic.
- The backend uses a route-dispatch chain in the Worker entry point rather than separately owned route modules.
- The current Worker configuration contains a single configured Discord guild ID and one role map.
- The current role and permission model is configured around the existing community's Discord roles.
- Existing D1 schema and APIs are primarily single-community scoped; they must not be exposed as multi-tenant simply by adding a community selector.

## 3. Existing business capabilities

Verified route families and UI modules in the current code include:

| Capability | Existing route / implementation family |
|---|---|
| Authentication | Discord OAuth login/callback, logout, session refresh |
| Identity | `/api/me` |
| Workspace overview | `/api/workspace/overview` |
| Notifications | `/api/notifications`, read, read-all |
| Search | `/api/search` |
| Community analytics | `/api/guild-analytics` |
| Staff roster and sync | `/api/staff`, `/api/staff/sync` |
| Permission administration | `/api/ops/permissions`, permission simulator |
| Session administration | `/api/ops/sessions` |
| Operations and audit | `/api/ops/logs`, monitoring, export |
| Contributions and reviews | `/api/contributions` |
| Suggestions | `/api/suggestions` |
| Polls | `/api/polls` |
| Team tasks | `/api/tasks` |
| Announcements | `/api/announcements` |
| Team calendar | `/api/calendar` |
| Community forum | `/api/forum/messages` |

These are existing capabilities and route families, not proof that each is already tenant-safe.

## 4. Existing engineering controls

The repository currently includes:
- CI with dependency installation, dependency audit, unit/integration tests and responsive browser tests.
- A production deployment workflow requiring a merged PR to `main`.
- Production D1 migration application in the deployment workflow.
- Separate Preview D1 configuration and Preview migration workflow.
- Production smoke tests for the expected version and unauthenticated API boundaries.
- Post-deployment release automation tied to the deployed commit.
- 22 ordered D1 migration files in the current main tree.
- A test suite covering permissions, migrations, API behavior, accessibility, responsive layouts, notifications, workspace overview, tasks, announcements, calendar, and release policy.

These controls must be preserved while modules are extracted. A refactor must not weaken deployment gates or silently apply schema changes to production.

## 5. Confirmed platformization gaps

The following are architectural gaps, not claims that current single-community behavior is defective:

1. No first-class organization entity or organization membership boundary is visible in the current platform model.
2. No first-class community installation registry and lifecycle is visible in the current Staff Hub configuration.
3. Discord guild configuration is currently represented through single-guild Worker variables.
4. Existing roles are mapped from one community's configured Discord role IDs.
5. Existing business tables and APIs were designed for the current community and do not yet demonstrate organization/community scope enforcement.
6. There is no shared, explicit authorization decision interface that accepts organization, community, action, and resource scope as first-class inputs.
7. The backend and frontend entry modules are too large to serve as long-term module ownership boundaries.
8. The existing search and notification capabilities are useful platform features, but their indexes, recipient targeting, and access policies need explicit tenant scopes before cross-community expansion.

## 6. Required migration strategy

Do not perform a full rewrite. Preserve the current production path while introducing the platform foundation incrementally.

1. **Characterize:** add tests that freeze current single-community behavior and document existing permission semantics.
2. **Extract without behavior change:** move cohesive helpers and route families behind module interfaces; keep existing routes and responses stable.
3. **Introduce tenant context:** define a validated request context containing actor, organization, community, and session.
4. **Introduce scoped authorization:** route all protected operations through a common deny-by-default policy interface.
5. **Add tenant schema using expand/migrate/contract:** create organization/community foundations without rewriting existing records in place.
6. **Backfill:** map the existing Nightgod community to one explicit organization/community record, with deterministic and reviewed mapping.
7. **Dual-read / compatibility:** preserve existing behavior while validating new scoped repositories against the legacy result.
8. **Enforce:** switch protected data paths to scoped repositories only after cross-tenant negative tests pass.
9. **Expand:** add organization/community context switching, tenant-aware search and notifications, and additional modules.

## 7. Mandatory acceptance tests

- A member of organization A cannot list, search, read, modify, or infer protected records in organization B.
- A member of community A cannot access community B data even when both belong to the same organization.
- Changing an organization/community ID in a URL, query, request body, or client state never grants access.
- A user with different roles in two communities receives only the permissions granted in the active scope.
- A platform operator grant is explicit, limited, expiring or revocable, and audited.
- Notification recipients and search results are scoped before pagination and counting.
- Existing Nightgod single-community flows continue to pass throughout migration.
- Bot command acknowledgement does not require the platform control plane to be available.

## 8. Next implementation work

The next code change should be a behavior-preserving extraction of shared request/security primitives and a formal request-context contract. Do not add organization/community tables until the current data ownership map and migration/backfill plan are reviewed. Do not switch production routes to tenant enforcement until negative isolation tests are in place.


## 9. Current implementation status — 2026-12-28

This section supersedes older gap statements above where the repository has since gained implementation. It describes the current platform branch, not a claim that every legacy business module is tenant-safe.

Implemented platform foundations:
- Organization, community, organization membership, community membership, role/permission, module entitlement, and platform audit data models are present in ordered migrations.
- Tenant request context resolves the active organization/community and actor membership; owner-only organization operations are separate from community-scoped grants.
- Signed Bot-to-Staff-Hub community onboarding provisions a new organization/community boundary after independent Discord verification.
- Organization member directory is owner-only and uses keyset pagination: `limit` defaults to 50 and accepts 1–100; optional `after` is a validated `role:discordSnowflake` cursor; response includes `nextCursor`.
- Organization membership recovery is owner-only and does not reactivate any community membership. Community access remains suspended until independently re-verified.
- Organization-scope audit events use a null community scope and are visible in the selected organization's audit feed without exposing sibling-community events.
- The legacy API boundary continues to preserve primary-community compatibility while denying unsupported customer-community access. Legacy route families listed in the inventory still require incremental tenant-native migration.

Still incomplete:
- Tenant-safe conversion of all legacy business modules, including suggestions, announcements, tasks, polls, calendar, forum, staff, contributions, analytics, search, and notifications.
- A reviewed workflow for grouping multiple independently onboarded communities under one organization.
- Production onboarding and Bot/Staff Hub Preview handshake using real Preview secrets and real Discord verification.
- Production migration, secrets, command registration, deployment, and public launch gates.

The older implementation strategy below is historical planning context. Current implementation decisions must follow the actual migrations, route handlers, and tests on the active platform branch.
