# Legacy API Tenant-Isolation Matrix

Status: code-inspection baseline for the tenant foundation branch. This document is an audit map, not a claim that legacy routes are tenant-safe.

## Security boundary

The current legacy request pipeline authenticates a Discord session and derives permissions from the single configured guild's role map. It does not yet resolve an organization/community membership context for these legacy routes. A route is not tenant-isolated merely because its permission check is correct for the current single-guild deployment.

The tenant foundation adds a separate verified context and a first community-scoped staff read API. Until each legacy route is migrated, the legacy route must remain unavailable for cross-customer use. Do not expose a tenant selector as authorization evidence.

## Route inventory and migration ownership

| Route family | Existing route surface | Required tenant ownership | Migration priority |
|---|---|---|---|
| Identity | `GET /api/me`, OAuth login/callback, logout | Platform identity/session; community memberships must be loaded separately | P0 |
| Workspace overview | `GET /api/workspace/overview` | Organization + selected community; every aggregated source must share that scope | P1 |
| Notifications | `GET /api/notifications`, read-all, per-item read | Personal recipient plus explicit organization/community origin | P1 |
| Search | `GET /api/search` | Organization/community-scoped index and result filtering before pagination | P1 |
| Community analytics | `GET /api/guild-analytics` | Community; never infer guild from global Worker configuration | P1 |
| Staff roster | `GET /api/staff`, sync, presence | Community; sync lease, role snapshots, staff and history all keyed by community | P0 |
| Staff detail | `GET /api/platform/community/staff`, detail | Already introduced as the first tenant-scoped read surface; preserve verified community filtering | P0 |
| Permission administration | `GET /api/ops/permissions`, per-role update, simulator | Community-specific role definitions and permissions; platform grants separate | P0 |
| Session administration | `GET /api/ops/sessions`, revoke | Platform identity sessions; cross-organization administration requires a separately scoped grant | P1 |
| Audit / operations logs | `GET /api/ops/logs`, monitoring, export | Organization/community scope plus actor scope; platform security events separately classified | P1 |
| Contributions | `GET/POST /api/contributions`, detail, review, return | Community; contribution, history, reviews, staff references and audit rows must share community key | P1 |
| Tasks | `GET/POST /api/tasks`, detail/update | Organization or community according to an explicit product decision; assignees must belong to that scope | P1 |
| Announcements | `GET/POST /api/announcements`, detail/read | Organization or community audience; read receipts must not cross tenant boundary | P1 |
| Calendar | `GET/POST /api/calendar`, detail/RSVP | Organization or community; event and RSVP ownership must match | P1 |
| Polls | `GET/POST /api/polls`, vote/detail | Community by default; poll, options, votes and audit must be tenant-bound | P1 |
| Suggestions | `GET/POST /api/suggestions`, detail/review/revise | Community; submitter, reviewer, review history and audit must be tenant-bound | P1 |
| Forum | `GET/POST /api/forum/messages`, detail/edit/delete | Community; message, author, moderation and audit must be tenant-bound | P1 |
| Public assets | `GET /public/guild-icon` | Public metadata only; validate requested Discord guild against active published community registry and rate-limit | P2 |
| Anonymous tracking | `POST /track/visit` | Aggregate platform telemetry; never accept caller-supplied tenant attribution | P2 |

## Mandatory implementation contract

Every tenant-owned route must:

1. Authenticate a platform session independently of legacy staff-row membership.
2. Resolve the selected community from a server-side membership join. A request cookie, path, body, query parameter or header is only a selector.
3. Confirm active organization and community, and reject suspended/uninstalled scopes.
4. Authorize a named action using current community permissions or a separately recorded, expiring platform grant.
5. Include the verified community/organization key in every SELECT, UPDATE, DELETE and relationship join.
6. Scope pagination counts, search, caches, notifications, exports, rate-limit keys and audit events.
7. Prevent cross-tenant foreign-key relationships in the schema where practical.
8. Return no sensitive presence fields unless the product's separate privacy rule authorizes the target view.
9. Write mutation and audit history atomically; use idempotency/optimistic concurrency for retries.
10. Have a negative test proving tenant A cannot read, mutate, count, export, notify, or infer tenant B data.

## Migration order

### P0 — Tenant entry and staff authorization
- Platform identity/session lifecycle.
- Organization/community membership bootstrap and OAuth verification.
- Community selection and verified request context.
- Community-scoped staff roster/detail, staff sync leases and role snapshots.
- Community-specific permission administration and explicit platform grant checks.

### P1 — Core collaboration data
- Workspace overview and notifications.
- Search.
- Contributions, tasks, announcements, calendar, polls, suggestions and forum.
- Analytics and audit/export surfaces.
- Add tenant ownership columns and composite foreign keys through additive expand/backfill/contract migrations. Do not reinterpret legacy rows without a verified owner mapping.

### P2 — Public and operational surfaces
- Public community metadata.
- Platform telemetry.
- Cache, rate-limit, retention and operational dashboards with tenant-safe keys.

## Release gates

- Every migrated route has positive and cross-tenant negative tests.
- Existing single-community behavior is characterized and regression-tested.
- No tenant-owned query is left unscoped.
- Migration rehearsal runs on isolated Preview D1 with foreign-key checks and representative legacy fixtures.
- Production D1 migration and Worker promotion remain separate, explicitly reviewed actions.
- Do not claim multi-tenant readiness while any P0/P1 route remains backed by the legacy single-guild authorization path.

## Current limitations

- This matrix is based on route inspection and current code structure, not a live Cloudflare production configuration audit.
- No production schema, production data or deployment was changed by this audit.
- Organization/community onboarding remains a separate stacked change and is not considered complete until invitation acceptance is wired into the authenticated OAuth lifecycle.
