# YeShenStudio Group Platform Architecture

**Status:** Architecture direction / proposed target model  
**Scope:** Long-term platform architecture. This document does not claim that every domain or workflow is implemented.

## 1. Product identity

YeShenStudio is a group-level, multi-business control and coordination platform. It is not a Discord-only dashboard and must not encode Discord concepts into the platform core.

Discord is the first major business domain and the current operational priority. Discord bots, guilds, support communities, moderation, tickets, automation and community administration belong to the Discord business domain. Future domains may be unrelated to Discord and must be addable without redesigning identity, tenancy, authorization, billing or the central control plane.

## 2. Architectural rule

Keep a small, stable, business-domain-neutral platform core. Put business-specific capabilities behind independently versioned domain modules and integration adapters.

The platform core owns:
- Group, organization and business-unit identity and lifecycle.
- Users, service identities, memberships and delegated administration.
- Authentication, authorization policy evaluation and audit history.
- Tenant context resolution and isolation.
- Module catalogue, enablement, entitlements and configuration boundaries.
- Integration registry, credentials references and event delivery metadata.
- Commercial account references, subscription state and usage metering interfaces.
- Operational health, security events and control-plane observability.

A domain module owns its own business records, workflows, business rules and domain-specific permissions. It must not bypass the platform's tenant context or authorization contract.

## 3. Target hierarchy

The long-term logical hierarchy is:

`Platform → Group → Organization → Business Unit → Workspace / Community → Domain Resources`

Not every customer must use every level. A small customer may have one organization and one workspace. A larger group may contain multiple organizations, business units and communities.

Discord Guilds are one kind of Community / external workspace, not the definition of an Organization or the root of the platform.

**Migration constraint:** The current implementation already has Organization → Community concepts. Do not reinterpret or bulk-migrate existing organization ownership implicitly. Introduce additional hierarchy levels only through explicit, audited migrations and owner-authorized workflows. Preserve existing Guild IDs, primary community and official support community.

## 4. Business-domain catalogue

The platform should support multiple independently governed domains, for example:

- **Discord & Community Operations:** Bot runtime, Guild installation, roles, tickets, moderation, community support and automation.
- **Digital Products & Services:** Product catalogue, delivery, customer entitlements and service operations.
- **Customer & Partner Operations:** CRM-like records, support relationships, partner access and customer portals.
- **Commerce & Finance:** Plans, subscriptions, invoices, payment-provider adapters, credits, usage and revenue reporting.
- **Internal Operations:** Staff workspaces, task routing, approvals, asset management and operational reporting.
- **Future Domains:** New business areas registered through the same module and integration contracts.

These are architectural extension points, not a statement that those businesses are currently implemented.

## 5. Module contract

Every business module should declare a versioned manifest containing:
- Stable module ID and semantic version.
- Domain and capability IDs.
- Required platform API version.
- Required permissions and supported policy scopes.
- Entitlement and usage-meter definitions.
- Configuration schema and secret references (never raw secrets in ordinary configuration).
- Event subscriptions and emitted event schemas.
- Health/readiness checks and operational ownership.
- Data-retention, export and deletion requirements.
- Dependencies, compatibility constraints and migration steps.

Modules must fail closed when tenant context, entitlement, required permission, dependency or configuration is missing or invalid. A disabled module must not enter its business handlers.

## 6. Tenant and authorization isolation

Every request, job, event and integration call must carry a server-verified tenant context. Never trust a browser-supplied organization, community, role or owner flag as authorization.

Authorization should support:
- Role-based grants for common administrative roles.
- Resource- and scope-aware policy checks for organization, business unit, workspace and resource.
- Explicit delegated administration with bounded scope and expiry where appropriate.
- Separation of platform operator, group owner, organization owner, business administrator and workspace administrator.
- Immutable audit records for privileged changes.

A grant in one organization or community must never imply access to a sibling tenant. Cross-domain access must be explicit and auditable.

## 7. Integration and event architecture

Use adapters for external systems (Discord, identity providers, payment providers, messaging, storage and future APIs). Domain modules must not directly depend on another vendor's identifiers as universal platform identifiers.

For asynchronous coordination, use versioned domain events and an outbox/inbox pattern with:
- Tenant-scoped event metadata.
- Idempotency keys and replay protection.
- Bounded retries, dead-letter handling and observable delivery state.
- Schema compatibility rules.
- No secrets or unnecessary personal data in event payloads.

Keep the Nightgod Bot runtime independently deployable. Connect it to Staff Hub through narrow, authenticated, versioned APIs and signed registry/event contracts. Do not merge runtime databases merely for convenience.

## 8. Commercial architecture

Commercial capabilities should be platform services, not hard-coded into Discord modules:
- Product and plan catalogue.
- Organization-level subscriptions and module entitlements.
- Usage meters and quotas.
- Invoice/payment-provider integration.
- Grace periods, suspension and cancellation lifecycle.
- Financial audit and reconciliation.

A payment-provider outage must not corrupt tenant ownership or authorization state. Billing state changes must be verified, idempotent and auditable.

## 9. Reliability, security and operations

Require:
- Separate development, Preview and production resources and credentials.
- Explicit human approval for production deployment and destructive migrations.
- Backups, restore drills and migration rollback/forward-recovery plans.
- Rate limits, quotas, abuse controls and vendor 429 handling.
- Structured logs, traces, metrics and per-tenant operational diagnostics without leaking cross-tenant data.
- API and event versioning, compatibility tests and staged rollouts.
- Security review for service-to-service trust, secret rotation, replay protection and tenant isolation.

## 10. Delivery strategy

Build in layers; do not attempt a risky big-bang rewrite.

1. Stabilize the current Organization → Community control plane and its isolation guarantees.
2. Complete real Preview Bot ↔ Staff Hub signed handshake and a controlled second-Guild pilot.
3. Introduce explicit multi-community organization workflows without implicit ownership transfers.
4. Establish the domain-module manifest and platform API contracts.
5. Migrate legacy Discord business capabilities module by module with positive and negative cross-tenant tests.
6. Add group/business-unit hierarchy only when a concrete use case and migration plan exist.
7. Add commercial services and additional business domains as separate bounded contexts.
8. Complete production readiness, backup/restore, operational and security gates before public launch.

## 11. Non-goals and guardrails

- Do not make Discord Guild ID the universal tenant or customer ID.
- Do not make Discord roles the universal authorization model.
- Do not place every future business table in the Bot database.
- Do not couple unrelated future domains to the Nightgod Bot release cycle.
- Do not enable a module merely because its code is deployed.
- Do not describe an architectural proposal as a shipped feature.
- Do not expose unfinished functionality to production users.

## 12. Acceptance criteria for future expansion

A new business domain is considered integrated only when it has:
1. A reviewed module manifest and ownership boundary.
2. Tenant-scoped storage and authorization tests.
3. Versioned APIs/events and idempotent integration behavior.
4. Entitlement, quota and lifecycle behavior where applicable.
5. Audit, observability, operational runbooks and data-retention rules.
6. Preview validation and an explicit production release decision.
