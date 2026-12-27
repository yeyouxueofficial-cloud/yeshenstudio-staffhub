# Nightgod Bot Registry Snapshot Integration

## Authority and data flow

- Staff Hub is the canonical control plane for organizations, organization memberships, communities, community memberships, Discord role permissions, module entitlements and scoped platform grants.
- Nightgod Bot remains an independently deployed runtime with its own Worker and D1 database.
- Bot pulls a read-only signed snapshot from Staff Hub every five minutes.
- The snapshot lease expires ten minutes after generation. If synchronization stops, the snapshot is paused, the signature is invalid, or D1 cannot apply the update atomically, tenant-scoped Bot actions fail closed when the lease expires.
- Bot never creates organizations or communities, grants permissions, changes entitlements, or writes canonical platform records.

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

The dedicated Staff Hub module-management screen and tenant role-permission editor are implemented in the current platform branch and deployed to the isolated Preview Worker. Their controls are not a customer self-service launch by themselves: the real Preview signed snapshot handshake, global command installation, reviewed Guild registration and support-module end-to-end checks remain release gates.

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
- Confirm no new Guild can execute any legacy single-community business module.
- Complete module-by-module tenant isolation before enabling any new customer Guild.

This integration does not itself declare multi-tenant readiness or a production release.
