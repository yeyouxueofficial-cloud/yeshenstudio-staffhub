# Cross-Community Platform Architecture

Status: Architecture baseline
Scope: Evolution of Staff Hub into a multi-organization, multi-community service platform
Release policy: This document does not declare or create a product release.

## 1. Product direction

The product evolves from a single-community staff administration website into a cross-community platform. Staff administration remains a first-class module, not the platform itself.

YeShenStudio provides two product lines:
- Web platform and related website services.
- Discord bot services, including the independently operated Nightgod Bot.

The platform control plane may provide shared identity, organization, tenant, permissions, billing entitlements, audit, configuration, and operational views. Bot interaction handling and runtime execution remain independently deployable and resilient. A control-plane outage must not automatically stop Discord interaction processing.

## 2. Architectural decisions

### 2.1 Start with a modular monolith

Use a modular monolith for the platform control plane until measured operational or scaling requirements justify service extraction. Do not introduce microservices, message brokers, service meshes, or additional paid infrastructure merely for appearance.

Each module owns its application logic and data-access boundary. Cross-module calls use explicit interfaces; modules must not reach into another module's internal tables or implementation.

### 2.2 Tenant hierarchy

Use the following logical hierarchy:

- Platform
  - Organization (customer / operator organization)
    - Community (a Discord guild or another supported community)
      - Module configuration and resources

A user may belong to multiple organizations and communities. Membership and grants are explicit and scoped. Membership in one community never implies membership or permissions in another.

### 2.3 Authorization model

Authorization is deny-by-default and evaluated on every protected request.

A permission decision must consider:
- Actor identity.
- Active organization.
- Active community when the resource is community-scoped.
- Action.
- Resource.
- Explicit role or permission grants.
- Resource ownership and policy constraints.

Organization membership and community membership are separate lifecycle boundaries. An organization owner may explicitly restore a suspended or removed organization membership, but that action must not reactivate any community membership. Existing community grants remain suspended and must be individually re-verified against Discord before they become effective again. Organization-level changes are recorded with organization scope (no community ID); community-level changes remain scoped to the selected community.

Never infer privileged access from display names, role names, client-side state, a management-team marker, or membership in a different community.

Platform operators, organization administrators, community administrators, module operators, and ordinary members are distinct scopes. Cross-tenant access requires a separately auditable platform-level grant.

### 2.4 Data isolation

Every tenant-owned record must carry the appropriate organization and/or community scope. Queries and mutations must apply the scope at the data-access boundary, not rely solely on UI filtering.

For every new tenant-scoped table:
- Define its owning scope.
- Define uniqueness constraints including the scope.
- Add indexes for common scoped queries.
- Add cross-tenant negative tests.
- Add migration and rollback/recovery notes.
- Avoid exposing sequential internal identifiers as authorization tokens.

Shared reference data must be explicitly classified as platform-global and read-only or governed by a dedicated platform policy.

### 2.5 Independent Bot runtime

Nightgod Bot remains a separate deployable runtime and separate data boundary. The platform may issue configuration, entitlement, and administrative requests through authenticated, narrowly scoped interfaces. Bot command acknowledgement and interaction handling must not depend on the platform dashboard being available.

Do not reuse Staff Hub secrets, D1 databases, deployment credentials, or runtime bindings for the Bot.

## 3. Platform module boundaries

Initial module boundaries:

1. Identity and sessions
2. Organizations and memberships
3. Communities and installations
4. Roles, grants, and policy evaluation
5. Unified workbench and navigation
6. Notifications and inbox
7. Global search
8. Staff Hub / community operations
9. Applications and approval workflows
10. Support cases and knowledge base
11. Audit and compliance records
12. Entitlements and service configuration
13. Analytics and operational health
14. Integration adapters, including Discord

Each module must document:
- Owned routes and UI entry points.
- Owned application services.
- Data ownership and migrations.
- Permission actions and resource scopes.
- Events or interfaces exposed to other modules.
- Tests and operational signals.

## 4. Core data concepts

The following are logical concepts, not a directive to create all tables in one migration:

- users
- identities
- sessions
- organizations
- organization_memberships
- communities
- community_installations
- community_memberships
- roles
- permissions
- role_permissions
- membership_role_grants
- resource_grants
- module_entitlements
- notifications
- audit_events

Use stable opaque identifiers. Enforce uniqueness at the correct scope, for example a Discord guild identifier is globally unique for a Discord installation, while a community-local role key is unique only within its community.

Do not duplicate Discord's source-of-truth member and role data without a clear cache, freshness, and reconciliation policy.

## 5. User experience

The unified workbench should provide:
- Organization and community context switching.
- A consistent module navigation system.
- A global notification inbox.
- Search across only resources the actor is authorized to discover.
- Clear context indicators so users know which organization/community they are operating in.
- Responsive layouts and accessible keyboard/touch interactions.

A context switch must invalidate or re-evaluate scoped client data. Hiding an item in the UI is never an authorization control.

## 6. Security and privacy requirements

- Secure, revocable sessions with rotation and expiry.
- CSRF protection for cookie-authenticated state-changing requests.
- Strict origin and redirect validation.
- Rate limits at identity, tenant, and sensitive-action scopes.
- Input validation and output encoding.
- Least-privilege service credentials.
- Append-only or tamper-evident audit treatment for privileged actions where feasible.
- No secrets, tokens, private customer data, or internal operational credentials in the public repository.
- Data retention and deletion policies must be documented per data category.
- Anonymous identity disclosure, where supported, requires a separately scoped permission, a reason, and an audit record.

## 7. Engineering and release controls

- Pull request required for changes to the protected production branch.
- CI must run tests, dependency audit, static checks, migration checks, and relevant browser tests.
- Database changes follow expand -> migrate -> contract.
- Tenant-boundary tests are mandatory for every new tenant-scoped feature.
- Preview validation must use non-production data and bindings.
- Production deployment requires successful checks and a reviewed, merged change.
- Post-deployment smoke tests verify the deployed version and critical authorization boundaries.
- Version numbers and release notes must reflect completed, verified scope. A branch name or roadmap proposal is not a release.

## 8. Delivery sequence

### Phase A — Baseline and inventory
- Map current routes, modules, tables, API handlers, roles, and external bindings.
- Identify single-community assumptions.
- Classify each resource as platform-, organization-, community-, or user-scoped.
- Establish an authorization matrix and data ownership map.

### Phase B — Platform foundation
- Introduce organization/community context abstractions without breaking current single-community operation.
- Implement explicit membership and scoped permission evaluation.
- Add tenant-scoped repository/data-access helpers.
- Add cross-tenant negative tests.

### Phase C — Unified workbench
- Add context switching and consistent navigation.
- Add notification inbox and global search with authorization-aware filtering.
- Preserve Staff Hub as a module.

### Phase D — Business modules
- Platformize staff operations, applications, approvals, support, knowledge, and audit.
- Add organization-level service configuration and entitlements.

### Phase E — Integrations and commercialization
- Connect the independent Bot runtime through narrow authenticated interfaces.
- Add customer onboarding, installation lifecycle, service plans, usage visibility, and support operations.
- Validate isolation and operational readiness before general availability.

## 9. Non-goals and guardrails

- No immediate rewrite of the entire application.
- No premature microservice split.
- No production schema migration as part of this architecture-document commit.
- No automatic merge of stale feature branches.
- No release declaration before implementation and acceptance tests.
- No dependency on paid infrastructure unless a measured requirement and cost review justify it.

## 10. Acceptance criteria for the foundation

The platform foundation is not complete until:
- Two organizations can be represented independently.
- One user can have different memberships and permissions in each organization.
- Two communities under one organization remain isolated.
- A user cannot read, modify, search, or infer another tenant's protected resources by changing IDs or request context.
- Platform-level access is explicit, limited, and audited.
- Staff Hub continues to operate for its current community during incremental migration.
- Bot runtime can continue acknowledging Discord interactions if the platform control plane is unavailable.
