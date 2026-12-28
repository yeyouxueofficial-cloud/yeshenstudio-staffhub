# Nightgod Bot Registry Snapshot Integration

## Authority and data flow

- Staff Hub is the canonical control plane for organizations, organization memberships, communities, community memberships, Discord role permissions, module entitlements and scoped platform grants.
- Nightgod Bot remains an independently deployed runtime with its own Worker and D1 database.
- Bot pulls a read-only signed snapshot from Staff Hub every five minutes.
- The snapshot lease expires ten minutes after generation. If synchronization stops, the snapshot is paused, the signature is invalid, or D1 cannot apply the update atomically, tenant-scoped Bot actions fail closed when the lease expires.
- Bot never creates organizations or communities, grants permissions, changes entitlements, or writes canonical platform records.

## Owner-driven Discord Guild onboarding

Endpoint: POST /api/internal/bot/community-install

The Bot exposes a tenant-safe `/setup` command to an unregistered Guild. The Discord interaction must contain a valid Guild/member identity and the `ADMINISTRATOR` or `MANAGE_GUILD` permission bit. The Bot signs the exact JSON body with HMAC-SHA256 over:

timestamp + newline + nonce + newline + POST + newline + /api/internal/bot/community-install + newline + lowercase SHA-256 hex digest of the exact request body

The request body contains `guildId` and `actorId`, with an optional `organizationId`. Staff Hub verifies the Bot service signature and one-time nonce, then independently calls the Discord API using its own Bot credential to fetch the Guild, complete role catalogue and invoking member. It verifies the Guild ID, actor membership, role references and the actual owner / Administrator / Manage Server permissions. The Bot's permission claim alone is not accepted as proof.

Without `organizationId`, Staff Hub creates a new Organization and Community for that Guild and marks the initiating member as organization owner. With `organizationId`, Staff Hub attaches the verified Guild to the existing active Organization only when the actor is also an active owner of that exact Organization. The actor therefore needs both (1) verified owner / Administrator / Manage Server rights in the target Discord Guild and (2) active YeShenStudio organization-owner membership. Organization admins and members cannot attach Guilds. The attach path does not create or change organization membership.

Both paths store the community membership and role snapshot, seed only the verified manager roles with `support.tickets.manage`, create an immutable audit event (`community_installed` or `community_attached`) and leave the support module **disabled**. All canonical rows are committed in one D1 batch. A Guild already registered anywhere returns HTTP 409; this flow never transfers an existing Guild, merges records or overwrites ownership.

The install endpoint shares the same secret and one-time nonce table as the registry snapshot endpoint. It is hidden when the secret is absent, rejects unsigned/replayed requests, bounds the request body, fails closed when D1 or Discord verification is unavailable, and is dispatched before browser CSRF checks because it accepts authenticated service-to-service requests only.

## Endpoint and signature

Endpoint: GET /api/internal/bot/registry-snapshot

Request authentication uses HMAC-SHA256 over the UTF-8 message:

timestamp + newline + nonce + newline + GET + newline + /api/internal/bot/registry-snapshot

Required headers:
- X-YeShen-Timestamp: Unix seconds; maximum clock skew is 60 seconds.
- X-YeShen-Nonce: 32–64 hexadecimal characters.
- X-YeShen-Signature: hexadecimal HMAC-SHA256.

The response is signed over timestamp + newline + nonce + newline + exact response body. The response returns the matching timestamp and nonce, a key ID, and the response signature. Both sides compare signatures in constant time.

After a request passes timestamp and HMAC validation, Staff Hub atomically claims the nonce in `bot_registry_sync_nonces` before reading any registry rows. Migration `0035_bot_registry_nonce_replay_guard.sql` stores the nonce with an expiry covering the accepted clock-skew window. Duplicate nonces receive HTTP 401; if the nonce table or D1 is unavailable, the endpoint fails closed with HTTP 503. Expired nonce rows are removed during a subsequent claim. This writes only the replay-protection record; the registry endpoint remains read-only for tenant data.

## Data contract

Schema version: 1.

Included:
- Organization identity and status.
- Organization memberships.
- Community identity, owning organization, Discord Guild ID and installation status.
- Community memberships and verified Discord role snapshot metadata.
- Community role definitions and explicit allow/deny permission rows.
- Per-community module entitlements and configuration.
- Platform/organization/community scoped grants, expiry, revocation and action rows.

Excluded:
- Discord OAuth access tokens and refresh tokens.
- Platform or legacy sessions and session hashes.
- Invitation tokens and invitation token hashes.
- Private profile information, message contents, support cases and anonymous suggestion identity.
- Billing credentials or payment information.

Each table is capped at 50,000 rows and the serialized snapshot is capped at 4 MiB. Oversized or incomplete snapshots are rejected rather than partially applied.

## Runtime configuration

Staff Hub Worker secret:
- BOT_REGISTRY_SYNC_SECRET: at least 32 characters of high-entropy random data.
- BOT_REGISTRY_SYNC_KEY_ID: optional safe identifier; defaults to staffhub-bot-registry-v1.

Nightgod Bot Worker:
- PLATFORM_REGISTRY_SYNC_SECRET: exactly the same secret value.
- PLATFORM_REGISTRY_SYNC_URL: the exact HTTPS endpoint URL.
- PLATFORM_REGISTRY_SYNC_KEY_ID: must match the Staff Hub key ID.

Never commit the shared secret to GitHub, wrangler.toml, workflow YAML, issue comments or logs. Preview must use a separate secret and the isolated Preview endpoint; never reuse the production secret in Preview.

## Discord Guild suspension lifecycle

Endpoint: POST /api/platform/organization/communities/suspend

- Requires an authenticated Staff Hub session, a currently active selected community in the organization, and an active organization-owner membership.
- The request identifies only the target community ID. Staff Hub resolves the target's organization from D1 and rejects targets outside the actor's organization.
- Suspension changes the target community to `suspended`, suspends its active community memberships while incrementing their permission versions, suspends currently enabled module entitlements, and writes an organization-scoped audit event in one D1 batch.
- Sibling communities and the organization membership remain unchanged. The owner can continue administering the organization through another active community.
- The endpoint refuses to suspend the organization's final active community, preventing accidental loss of the only control-plane entry point.
- If the selected community itself is suspended, its selection cookie is cleared.
- The signed registry snapshot carries the suspended community/membership/entitlement state to the Bot. The Bot must fail closed for that Guild after applying the next valid snapshot; the existing snapshot lease remains the upper bound if synchronization is interrupted.
- Suspension is intentionally non-destructive: it does not delete Guild data, role mappings, tickets or audit history.
- Re-enabling a suspended Guild is handled only by the separate `POST /api/platform/organization/communities/reactivate` endpoint, called from another active community in the same organization.
- The actor must remain an active organization owner and must be independently verified through the Staff Hub Bot credential against Discord's live Guild, member and complete role endpoints. The actor must be the Guild owner or hold `ADMINISTRATOR` / `MANAGE_GUILD` through a currently assigned role (including @everyone permissions).
- A failed Discord lookup, malformed response, missing membership, rate limit or insufficient permission fails closed without reactivating the Guild.
- Reactivation restores only the verified owner's suspended community membership, refreshes that member's role snapshot and permission version, and rebuilds the role catalogue from the complete current Discord snapshot. Existing roles absent from the fresh snapshot are disabled; existing permission mappings are retained but cannot authorize disabled roles.
- All other community memberships remain suspended and must be individually re-verified. Module entitlements remain suspended and require an explicit owner action to re-enable; restoration never silently turns services back on.
- The reactivation and owner verification are recorded as `community_reactivated` in the audit log.

The endpoint and its owner-only, sibling-isolation, membership-version, module-entitlement and audit tests are implemented on the current Draft branch. A passing CI run is required before considering the change validated.

## Atomic mirror update

Bot validates the response signature, timestamp, nonce, key ID, schema version, row limits and expiry before writing. One D1 batch:
1. Marks existing memberships, roles, grants and entitlements inactive.
2. Upserts the complete signed snapshot.
3. Updates the registry revision and ten-minute lease last.

D1 batch failure leaves the previous snapshot and lease untouched. Stale tenant data is never silently accepted as a new snapshot. Audit references remain preserved when an organization or community becomes inactive.

## Tenant module entitlement API

The current first module is support only:

- GET /api/platform/community/modules requires the authenticated tenant session and either modules.view or modules.manage.
- PUT /api/platform/community/modules/support requires modules.manage and an active, recently verified organization/community membership.
- The write path accepts only enabled, disabled or suspended states, a valid Discord category-channel snowflake, and an optional valid start/expiry window. It records the acting Discord user and update time.
- The API does not accept client-supplied organization or community identifiers; it resolves the selected community from the secure session cookie and current D1 memberships.
- The Bot consumes the resulting entitlement through the signed snapshot and checks the module status, time window, community membership and support.tickets.manage role grant on every protected action.

The dedicated Staff Hub module-management screen, tenant role-permission editor and signed owner-driven Guild provisioning endpoint are implemented in the current platform branch and deployed to the isolated Preview Worker. They do not by themselves constitute a customer launch: the real signed Preview Bot handshake, Preview Bot Worker/D1, global command installation, one authorized Guild pilot and support-module end-to-end checks remain release gates.

## Discord role catalogue and scoped permission management

- An organization owner can request a complete role snapshot from the Discord API for the selected, database-resolved Guild. The request does not accept a client-supplied Guild ID.
- The sync validates the full response, duplicate IDs, role positions and the Guild's @everyone role before any database mutation. Redirects are rejected.
- The full role catalogue and audit event are committed in one D1 batch. Roles missing from a successful complete snapshot become disabled; their permission rows are retained for safe restoration if a role reappears. Disabled roles cannot authorize Bot actions.
- Only an active organization owner can sync roles or edit tenant role permissions. Permission writes accept the fixed initial catalogue only: modules.view, modules.manage, permissions.view, staff.view, staff.sync and support.tickets.manage.
- Owner access to role/module read views is allowed so a new organization can bootstrap its first delegated permission set without pre-existing community grants.
- Configuration changes are recorded in platform_audit_events. The audit read endpoint is owner-only and scoped to the currently selected organization and community.

## Staff Hub community administration UI

- Add a dedicated Platform Community Administration workspace to the signed-in dashboard.
- Load only communities returned by the authenticated platform tenant list; selecting a community calls the server-side tenant selection endpoint, which independently verifies the active session, organization/community membership and fresh Discord role verification.
- The UI displays the verified organization-owner state returned by the tenant context endpoint. Owner-only controls (Discord role sync, role permission writes and audit history) are hidden for non-owners; module writes are shown only to owners or members granted modules.manage.
- Owners can synchronize Discord roles, select an active role and edit the fixed six-permission catalogue. The UI never accepts a client-supplied Guild ID.
- Authorized module managers can configure the support module status, category channel ID and optional activation/expiry window. The server validates the category against Discord before saving.
- The audit view is scoped to the selected organization/community and is only requested for organization owners.
- This workspace intentionally does not imply that legacy single-community business APIs or their existing records have already been migrated to tenant scoping.

## Activation and release gates

The code is implemented in stacked pull requests, but no production shared secret is configured by these changes. The endpoint therefore remains hidden until configured, and the Bot cannot resolve a registered community until it has received a fresh signed snapshot.

Before production activation:
- Configure and independently verify the shared secret in both Workers.
- Configure a separate Preview secret and endpoint; verify a full Preview snapshot pull and D1 apply. The current Preview smoke workflow verifies the endpoint is hidden or rejects unsigned requests; it does not yet prove a signed Preview handshake.
- The actual Staff Hub snapshot handler and Nightgod Bot synchronizer now run together in a cross-repository CI test with an ephemeral test-only key. That test validates a populated two-community snapshot, real Bot registry migration in SQLite, atomic mirror apply, community context, membership, support entitlement and community-scoped role authorization. It does not replace the signed Preview Worker test.
- Test signature tampering, stale timestamp, replayed nonce, expired lease, revoked membership, revoked role permission, expired entitlement, oversized snapshot and D1 batch failure.
- Confirm legacy primary and official-support Guild behavior remains unchanged.
- Confirm `/setup` creates a new tenant only after independent Discord owner/Administrator/Manage Server verification; optional `organization_id` attachment must additionally require the actor to be an active owner of the target organization. Verify duplicate Guild registration cannot transfer or overwrite an existing tenant.
- The signed multi-Guild attachment path and Bot `/setup organization_id` option are implemented in the current Draft branches with positive/negative tests; global Discord command registration and real Preview end-to-end attachment are still pending.
- Confirm no new Guild can execute any legacy single-community business module.
- Complete module-by-module tenant isolation before enabling any new customer Guild.

This integration does not itself declare multi-tenant readiness or a production release.
