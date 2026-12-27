# Platform Data Ownership and Tenant Migration Map

Status: repository-derived design inventory; no production D1 introspection performed
Baseline: Staff Hub main after the platform architecture and current-state inventory PRs
Purpose: identify ownership boundaries before any organization/community schema migration

## 1. Ownership model

The target hierarchy is:

- Platform: global identity, platform operators, service catalog, cross-product configuration, platform security events.
- Organization: customer/account boundary, organization membership, billing/plan metadata when introduced.
- Community: one Discord guild installation inside an organization; all community workspaces and operational data belong to exactly one community.
- Actor: a Discord identity may participate in multiple organizations and communities. A Discord user ID is not a tenant key.

An organization may contain multiple communities. A community belongs to exactly one organization. A community's role IDs and permissions are resolved only inside that community. No role, rank, staff status, or management marker is inherited across communities.

## 2. Existing table ownership classification

| Existing table | Current purpose | Target owner | Migration notes |
|---|---|---|---|
| `staff` | Discord staff roster and role snapshot | Community | Current primary key is only `discord_id`; change to a community-scoped identity record or surrogate key plus UNIQUE(community_id, discord_id). A person may be staff in several communities. |
| `role_permissions` | Discord role-to-permission grants | Community | Must include community scope; role IDs are globally unique identifiers but grants must remain installation-specific. |
| `staff_history` | Staff roster and role changes | Community | Must reference the community-scoped staff record; actor and subject identities remain global Discord IDs with community context. |
| `staff_sync_state` | Discord roster sync cursor/lease | Community | Replace singleton `id='guild'` with one sync state per community installation. Lease tokens and cursors must not collide across installations. |
| `sessions` | Authenticated Discord identity sessions | Platform identity | Session authenticates the person, not a tenant. Resolve organization/community memberships after session validation. Never store active tenant selection as proof of membership. |
| `oauth_states` | OAuth CSRF state | Platform identity | Global authentication flow state; no community ownership required. |
| `contributions` | Staff contributions and points | Community | Add community scope and scope every list/read/write/aggregate. Subject staff references must be community-consistent. |
| `contribution_reviews` | Contribution decisions | Community | Scope and enforce same-community parent relationship. |
| `contribution_history` | Contribution edits | Community | Scope and enforce same-community parent relationship. |
| `polls` | Community polls | Community | Scope parent records and all status/count queries. |
| `poll_options` | Poll options | Community | Carry or derive community through a composite parent key; enforce same-community parent relationship. |
| `votes` | Per-user poll votes | Community | Uniqueness must be per community/poll/voter; user-global uniqueness is not a tenant boundary. |
| `suggestions` | Community suggestions | Community | Scope all listing, moderation, soft-delete, and audit paths. |
| `suggestion_reviews` | Suggestion decisions | Community | Scope and enforce same-community parent relationship. |
| `forum_messages` | Staff forum posts | Community | Scope list, edit, delete, moderation and pagination before counts. |
| `guild_analytics_snapshots` | Daily Discord server analytics | Community | Current date-only primary key cannot support multiple guilds; use (community_id, snapshot_date). |
| `team_tasks` | Shared team tasks | Community | Scope task, assignee lookup, list, status transition, and notifications. |
| `announcements` | Community announcements | Community | Scope publishing, archive, pin, expiry, and reads. |
| `announcement_reads` | Per-user announcement read state | Community | Enforce same-community announcement and actor membership. |
| `calendar_events` | Community calendar events | Community | Scope event list, create, update and delete. |
| `calendar_rsvps` | Per-user event responses | Community | Enforce same-community event and actor membership. |
| `staff_notifications` | Private inbox items | Community | Add community scope; recipient visibility and entity target must be scoped. A user's inbox can contain items from several communities but never be implicitly merged. |
| `audit_logs` | Community business-operation audit | Community | Add community and organization scope; immutable actor/action/target evidence. Platform-wide events belong in a separate platform audit stream. |
| `system_activity_logs` | HTTP/security/operational events | Platform, optionally tenant-attributed | Tenant IDs nullable for unauthenticated/global events; tenant attribution must come from verified request context, never request parameters. |
| `site_visit_logs` | Site visit telemetry | Platform, optionally tenant-attributed | Keep visitor key hashed; do not add raw IP. Tenant attribution only after verified session/context. |

## 3. Relationship and key risks

The current schema uses Discord IDs and integer IDs as local keys without organization/community scope. Specific risks to resolve before backfill:

1. `staff.discord_id` is the current global primary key. This prevents representing one Discord user as a member/staff record in multiple communities with independent roles and status.
2. Child records such as contributions, polls, suggestions, forum messages, tasks, announcements, and calendar events use local integer IDs. These IDs are not sufficient authorization selectors; every access must join through the verified community scope.
3. Several child tables reference parent rows without carrying a community key. Migration should use composite unique keys and composite foreign keys (or a stable tenant-scoped surrogate key) so cross-community parent/child attachment is impossible at the database layer.
4. `guild_analytics_snapshots.snapshot_date` is currently the primary key. Multiple communities would overwrite or reject same-day snapshots without a composite key.
5. `staff_sync_state` is a singleton row named `guild`; multi-community sync requires independent cursor and lease ownership per installation.
6. `role_permissions` currently keys by (role_id, permission). The target key must include community_id even though Discord role IDs are globally unique, so permission configuration is explicitly tied to the installation.
7. `staff_notifications` is recipient-centric. Tenant context must be retained for each event so an inbox view can filter before pagination and counts.
8. Session identity and tenant membership are separate. A valid Discord OAuth session alone does not establish access to any organization or community.

## 4. Safe migration sequence

1. Preserve the existing single-community routes and behavior with characterization tests.
2. Add organization, organization-membership, community, community-membership and installation registry tables in a separate additive migration after schema review.
3. Create one reviewed organization and community mapping for the existing configured Discord guild. Do not infer customer ownership from a Discord guild ID.
4. Add nullable tenant columns to existing community-owned tables; backfill only the known legacy community using an explicit reviewed mapping.
5. Validate every row is mapped exactly once; reject orphaned, ambiguous, or duplicate relationships.
6. Add tenant-aware composite indexes, unique constraints and foreign keys after validation.
7. Introduce tenant-scoped repository methods and dual-read comparisons while legacy paths remain available.
8. Add cross-organization and cross-community negative tests for every route family, search, notifications, counts, exports and background jobs.
9. Switch reads and writes to tenant-scoped repositories only after all isolation tests pass.
10. Remove legacy fallback only in a separately reviewed release after production compatibility evidence exists.

## 5. Mandatory test matrix

- Same Discord actor is a member of communities A and B with different roles; permissions never leak.
- Same actor belongs to organization A and organization B; organization membership is independent.
- Community A cannot read or infer community B records by changing path, query, body, sort, filter, cursor, or client state.
- Parent and child rows cannot be linked across communities (poll/options/votes, announcement/reads, event/RSVP, contribution/reviews/history, suggestion/reviews).
- Search and notifications filter tenant scope before pagination, totals, unread counts, and ranking.
- Background sync jobs, cron jobs, exports, analytics caches and rate limits include community scope.
- A removed membership or revoked platform grant is reflected without relying on stale client-selected tenant state.
- Existing Nightgod single-community behavior remains unchanged during expand/migrate/contract.
- Bot command acknowledgement and execution remain independent of Staff Hub control-plane availability.

## 6. Legacy API compatibility boundary

While legacy business tables remain single-community and unscoped, they are explicitly treated as the configured primary Discord community only. When platform tenancy is enabled and a request carries a selected `ng_community` cookie, the legacy API boundary resolves that community ID against an active registry row and compares its Discord Guild ID with the configured `DISCORD_GUILD_ID`. Requests selected into another community, or carrying an unknown, inactive or malformed community selector, are denied before legacy business API queries run. This prevents a customer tenant from silently falling through to the old global tables.

No selected tenant cookie preserves the pre-existing primary-community compatibility path. This is not a replacement for full tenant migration: the legacy tables remain unscoped, and customer-specific operations must use tenant-native repositories and APIs until each module has completed additive schema migration, explicit backfill, composite relationship constraints and cross-tenant negative tests.

## 7. Operational boundary

This document is derived from repository schema and migrations only. No Cloudflare D1 production database was queried, exported, modified, or migrated for this inventory. A production schema migration is prohibited until the actual D1 schema/version state is separately verified and a reviewed backfill has passed against isolated Preview D1.
