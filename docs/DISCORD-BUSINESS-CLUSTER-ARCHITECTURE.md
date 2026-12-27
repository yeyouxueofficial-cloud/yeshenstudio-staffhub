# Discord Business Cluster — Product and Engineering Plan

**Priority:** Current primary business domain
**Status:** Target architecture and delivery inventory, not a declaration that every capability is tenant-ready
**Related platform architecture:** GROUP-PLATFORM-ARCHITECTURE.md, PLATFORM-LEGACY-API-INVENTORY.md, PLATFORM-DATA-OWNERSHIP.md

## 1. Priority statement

YeShenStudio is designed to become a multi-business group platform, but the current execution priority is the Discord Business Cluster. Do not dilute near-term engineering capacity across hypothetical future industries. Build a complete, secure and commercially operable Discord product family first, while keeping the platform core domain-neutral.

Discord is the first business domain, not the universal platform identity model. A Discord Guild is a community installation/workspace inside an Organization. Discord user IDs, role IDs and Guild IDs must not become universal identifiers for unrelated future businesses.

## 2. Discord cluster capability map

### A. Bot runtime and application services
- Nightgod Bot runtime and interaction gateway.
- Slash commands, command registration and localization.
- Guild installation, setup, configuration and uninstall lifecycle.
- Runtime health, latency, rate limits and dependency degradation.
- Versioned Bot-to-control-plane registry synchronization.
- Per-Guild module enablement and entitlement enforcement.

### B. Community administration and governance
- Guild identity and verified installation ownership.
- Role catalogue synchronization and role-to-platform-permission mapping.
- Community member access, verification, suspension and recovery.
- Delegated community administrators with bounded permissions.
- Community audit trail and administrative action history.
- Safe handling of role deletion, role changes and stale Discord cache.

### C. Support and service operations
- Ticket creation, assignment, claim, priority and closure.
- Queue, metrics, service hours and escalation policies.
- Category/channel configuration validated against the selected Guild.
- Staff assignment and least-privilege access to tickets.
- Customer-visible support status and service entitlement.
- Knowledge articles and reusable response templates as a separately scoped follow-on module.

### D. Staff and collaboration workspace
- Staff roster and community-specific roles.
- Contributions, review and recognition.
- Team tasks, announcements, calendar and RSVP.
- Staff forum and internal notifications.
- Community analytics and operational dashboards.
- Search scoped by organization/community and permissions.

### E. Customer and commercial operations
- Customer organization and multiple Guilds under an explicitly authorized organization.
- Module catalogue, plans, entitlements, quotas and usage records.
- Subscription lifecycle and payment-provider adapter.
- Customer portal, installation health and support contact.
- Usage visibility and billing audit.

Commercial capabilities are a required direction, but payment processing, billing and paid plan activation are not considered implemented until their own integrations, reconciliation, security and Preview tests exist.

## 3. Current verified implementation boundary

The current platform branch has established:
- Organization → Community tenant foundation and membership boundaries.
- Signed Bot-to-Staff-Hub Guild onboarding endpoint with independent Discord verification.
- Signed registry snapshot contract and replay protection.
- Owner-managed role synchronization, permission grants, module entitlement and scoped audit.
- Owner-managed community and organization membership lifecycle.
- Support module configuration with Guild-local category validation.
- Bot /setup flow and tenant-safe command registry foundations.
- Legacy API compatibility boundary that blocks unsupported customer Guilds from unscoped legacy data.

The following remain explicit release gates:
- Real Preview shared-secret configuration and real Bot Worker ↔ Staff Hub Worker signed handshake.
- Controlled second-Guild installation and end-to-end tenant isolation pilot.
- Production readiness of Bot command registration and new-Guild runtime routing.
- Migration of legacy Staff Hub modules listed in PLATFORM-LEGACY-API-INVENTORY.md.
- Commercial subscriptions, billing, quotas and customer lifecycle.
- Production migration, backup/restore rehearsal, security review and release authorization.

## 4. Recommended implementation sequence

### Track 1 — Multi-Guild organization management
1. Add owner-authorized attach flow for an already independently verified Guild to an existing organization.
2. Independently verify the actor's live Discord permissions for the target Guild.
3. Reject Guilds already registered to any organization; never silently transfer ownership.
4. Use expiring, one-time, purpose-bound invitations or authorization challenges.
5. Atomically write community, membership, installation and audit records.
6. Add detach/suspend lifecycle with explicit effects on Bot runtime and customer data retention.
7. Test replay, expiry, wrong Guild, wrong actor, cross-organization conflict, duplicate installation and partial failure.

### Track 2 — Real Bot/control-plane integration
1. Configure isolated Preview-only service credentials with least privilege.
2. Execute the actual signed request from Bot Preview to Staff Hub Preview.
3. Verify nonce replay rejection, timestamp expiry, response signature, snapshot lease and malformed snapshot handling.
4. Verify organization/community suspension and membership changes reach the Bot registry.
5. Verify the Bot denies protected actions on stale/expired registry state while still acknowledging Discord interactions.
6. Keep production credentials and command registration untouched until separately approved.

### Track 3 — Discord module platformization
Migrate one module at a time from legacy single-Guild data to tenant-scoped data. Initial order:
1. Staff roster and role synchronization.
2. Support tickets and support operations.
3. Announcements and notifications.
4. Tasks and calendar.
5. Suggestions, polls and forum.
6. Contributions and reviews.
7. Analytics, search and exports.

For every module: define table ownership, composite parent/child constraints, tenant-scoped repositories, permission actions, audit events, backfill, dual-read comparison, positive tests and cross-community negative tests. Scope filters must be applied before counts, pagination, sorting, search ranking and exports.

### Track 4 — Commercial readiness
1. Define Discord-specific service plans and module entitlements using platform-neutral billing contracts.
2. Add metering and quota enforcement with idempotent usage events.
3. Add customer-facing plan, installation and usage views.
4. Integrate a payment provider only after webhook verification, reconciliation, refund and failure-state handling are specified.
5. Test grace periods, payment failure, cancellation, suspension and reactivation without corrupting tenant ownership.

## 5. Non-negotiable runtime guarantees

- Discord interaction acknowledgement must not depend on Staff Hub availability.
- Bot runtime and Staff Hub remain independently deployable and have separate databases/secrets.
- A missing, expired, invalid or unverifiable tenant registry must fail closed for protected tenant actions.
- No new Guild may reach legacy single-community tables.
- Guild ownership and organization association changes are explicit, verified, atomic and audited.
- Module entitlements are enforced server-side by both control plane and Bot where applicable.
- Tenant context is derived from verified server-side records, never trusted from a client-supplied Guild or organization ID.
- Existing primary Guild and official support Guild remain intact throughout migration.

## 6. Release gates

A Discord cluster capability is not production-ready merely because its UI or command exists. Require:
- CI and relevant browser tests pass.
- Preview D1 migrations and Worker deployment pass.
- Real service-to-service authentication and replay tests pass.
- At least two isolated Guilds prove positive and negative access behavior.
- Operational metrics, rate limits and failure behavior are documented.
- Backup/restore and rollback/forward-recovery strategy is reviewed.
- Production release is separately authorized and smoke-tested.

## 7. Immediate next engineering priorities

1. Complete secure multi-Guild organization attachment workflow.
2. Complete real Preview Bot ↔ Staff Hub handshake.
3. Add Bot registry tests for suspended organization/community membership and entitlement changes.
4. Begin the first legacy Discord module migration only after the schema/backfill plan for that module is reviewed.

Future non-Discord business domains remain architectural extension points. They must not displace the Discord cluster from the current delivery priority.
