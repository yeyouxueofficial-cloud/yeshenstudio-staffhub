# Legacy API and Module Migration Inventory

Status: source-derived inventory for the platform multi-community migration
Branch: `platform/bot-registry-sync`
Purpose: keep legacy single-community APIs visible as explicit migration work; this inventory is not a claim that these modules are tenant-ready.

## 1. Current API surface

The current Worker routes the following legacy business and administration API families through the main request handler:

| API family | Current routes | Existing data / behavior | Migration status |
|---|---|---|---|
| Workspace | `GET /api/workspace/overview` | Aggregated staff/workspace dashboard | Legacy primary-community only |
| Notifications | `GET /api/notifications`, `POST /api/notifications/read-all`, per-item read route | Recipient inbox and unread counts | Legacy primary-community only |
| Search | `GET /api/search` | Cross-module search | Legacy primary-community only; tenant filter must happen before ranking and pagination |
| Guild analytics | `GET /api/guild-analytics` | Guild metrics and historical snapshots | Legacy primary-community only; cache keys and snapshot keys require community scope |
| Operations | `/api/ops/sessions`, `/api/ops/permissions`, `/api/ops/logs` and monitoring/export routes | Session operations, role permissions, audit/operational logs | Legacy primary-community only; distinguish community audit from platform security events |
| Announcements | `/api/announcements` and item/read routes | Announcement lifecycle and per-user read state | Legacy primary-community only |
| Calendar | `/api/calendar` and item/RSVP routes | Community events and RSVP state | Legacy primary-community only |
| Tasks | `/api/tasks` and item routes | Shared team tasks and assignments | Legacy primary-community only |
| Forum | `/api/forum/messages` and item routes | Staff forum messages | Legacy primary-community only |
| Staff | `/api/staff`, `/api/staff/sync`, staff presence routes | Staff roster, role refresh and presence | Legacy primary-community only; community-scoped staff identity foundation exists, but legacy route conversion is not complete |
| Contributions | `/api/contributions` and item/review/return routes | Contribution records, review decisions and history | Legacy primary-community only |
| Polls | `/api/polls` and item/vote routes | Polls, options and votes | Legacy primary-community only |
| Suggestions | `/api/suggestions` and item/review routes | Community suggestions and review history | Legacy primary-community only |

The platform-native API family currently covers tenant context, community selection, role synchronization, role permissions, module entitlements, scoped audit history, Bot registry snapshots and signed Guild onboarding. These are control-plane functions; they do not convert the legacy business APIs above into tenant-native modules.

## 2. Explicit module gaps

The current Staff Hub Worker source does not expose dedicated application/approval, knowledge-base/article, or customer service-case API route families. Do not describe these as migrated or ready for tenant onboarding based only on the platform registry or support-module entitlement work.

Before implementing these modules, define their data ownership, lifecycle, actor permissions, retention, audit events, and cross-community relationship constraints. A Discord support-ticket command path in the Bot is a separate product surface from Staff Hub service-case records.

## 3. Interim security boundary

While the listed legacy business tables remain unscoped, they are treated as primary-community-only. With platform tenancy enabled, a selected community is resolved against the active community registry. A selected non-primary, unknown, inactive, malformed, empty, or duplicate community selector is denied before the legacy API executes. The no-selection path remains compatible with the existing primary community.

This is a defensive compatibility barrier, not tenant isolation or migration. A future customer community must use tenant-native repositories and routes; it must never be allowed to reach these global legacy tables.

The separately dispatched `GET /api/me` endpoint retains only the minimal account identity needed to render the signed-in application shell when a non-primary tenant is selected. It returns an empty legacy permission set and does not expose primary-community role IDs, rank, presence, or contribution totals. This is not a substitute for the platform session and membership checks used by `/api/platform/*`.

## 4. Required migration order

1. Create a module-by-module table and route inventory from the actual deployed schema and source.
2. Confirm the existing primary-community organization/community mapping; do not infer it from arbitrary request data.
3. Add tenant-scoped parent keys and composite child relationships using additive migrations.
4. Backfill only through an explicitly reviewed primary-community mapping; validate every row and every parent/child relationship.
5. Implement tenant-scoped repositories that receive a verified community context from the server, never a client-supplied community ID as authority.
6. Add positive same-community tests and negative cross-community tests for reads, writes, search, totals, pagination, exports, notifications, caches and background jobs.
7. Compare legacy and scoped reads in isolated Preview before switching the route.
8. Keep legacy primary-community compatibility until the scoped implementation passes release gates; remove fallback only in a separately reviewed change.

## 5. Release gate

No customer Guild should receive legacy Staff Hub business APIs until the relevant module has completed schema migration, explicit backfill, scoped authorization, composite relationship enforcement, audit coverage, cross-tenant regression tests and isolated Preview validation. Existing primary/support Guild operation remains unchanged during this migration.

## Tenant audit feed pagination

The tenant-native `GET /api/platform/community/audit` endpoint now supports bounded keyset pagination via `limit` (1–100) and `beforeId` (the last event ID from the previous page). It fetches at most one extra row to determine whether a next page exists and returns `nextCursor` or `null`. The query is always constrained by the freshly resolved organization and community; callers cannot supply either scope. Invalid cursors return HTTP 400. The endpoint remains organization-owner-only.


## Platform-native organization management APIs

The following routes are tenant-native platform control-plane APIs, not legacy business APIs:

| Route | Scope / authorization | Notes |
|---|---|---|
| `GET /api/platform/organization/members?limit=50&after=<cursor>` | Active selected organization; organization owner only | Keyset pagination. `limit` accepts 1–100; `after` is a validated `owner:`, `admin:`, or `member:` cursor followed by a Discord snowflake. Returns `members` and nullable `nextCursor`. |
| `POST /api/platform/organization/members/:discordUserId/restore` | Active selected organization; organization owner only | Restores organization membership only. It must not reactivate any community membership; Discord membership must be independently re-verified per community. |
| `GET /api/platform/community/audit?limit=...&beforeId=...` | Active selected organization/community; organization owner only | Community events plus organization-scope events for the same organization. Events from sibling communities remain excluded. |

These control-plane routes do not imply that the legacy business route families in the inventory above have completed tenant migration.
