# Platform Invitation OAuth

## Scope

This flow is separate from the legacy `/auth/login` and `/auth/callback` staff-only login. It establishes a platform-level Discord identity and consumes one pending organization or community invitation. It does not create a legacy `staff` row.

The flow remains behind `PLATFORM_TENANCY_ENABLED=true`. Production must keep this flag disabled until the production migration, OAuth redirect registration, end-to-end tests, and release approval are complete.

## Routes

- `GET /auth/platform-invite/start?token=<opaque-invite-token>`: validates a pending invite and starts Discord OAuth.
- `GET /auth/platform-invite/callback?code=...&state=...`: consumes the one-time OAuth state, verifies the Discord identity, accepts the invite, and creates a platform session.
- `GET /platform-onboarding.html`: minimal organization/community workspace landing page.
- `GET /api/platform/workspace`: returns the authenticated user's active organizations and their active communities.

## Security properties

1. Invitation tokens are high-entropy opaque values. D1 stores only SHA-256 hashes.
2. OAuth state and the browser nonce are independently generated and stored only as SHA-256 hashes. State is bound to a state-specific HttpOnly, Secure, SameSite=Lax cookie, expires after ten minutes, and is deleted on first valid callback.
3. OAuth state stores invitation type, invitation ID, and invitation-token hash; it never stores a raw invitation token or Discord access token.
4. Callback re-reads the invitation and verifies that it is still pending, unexpired, not revoked, and belongs to an active organization. The inviter must still be an active organization member.
5. Discord user ID must exactly match the invitation target.
6. Community invitations additionally request `guilds.members.read` and verify the user is an active, non-pending member of the exact guild recorded for the invited community. The returned Discord role IDs are stored as a verified snapshot; effective permissions still come only from `community_role_permissions`.
7. Invitation consumption, membership creation/reactivation, and platform-session creation are performed in one D1 batch. Conditional updates and `changes()=1` guards prevent replay and concurrent acceptance.
8. Organization invitations always create a `member` membership. An invitation's legacy/display `membership_role` value does not automatically grant admin or owner authority. Permission grants must be configured separately.
9. Community invitation acceptance creates no staff row and no explicit permission grant. It only stores the verified Discord role snapshot.
10. Discord OAuth access tokens are used in memory for identity/community verification and are never persisted or logged.
11. The invitation routes are rate-limited and reject requests while the platform tenancy feature flag is disabled.

## Discord application configuration

Register this redirect URI in the Discord Developer Portal for the Staff Hub OAuth application:

```text
https://staffhub.yeshenstudio.workers.dev/auth/platform-invite/callback
```

Set the Cloudflare Worker variable `PLATFORM_INVITE_REDIRECT_URI` to the exact same URL. Preview deployments must use a separately registered Preview OAuth redirect URI and the matching Preview variable; do not point Preview callbacks at production.

Organization invitations request `identify`. Community invitations request `identify guilds.members.read`; the user must consent to the latter scope and must already be a member of the invited Discord guild.

## Session and workspace

A successful acceptance creates a platform session with a 12-hour absolute expiry and the existing 30-minute idle timeout. The session is independent of the legacy staff table. The landing page lists active organizations even when they do not yet contain an assigned community.

This is an onboarding foundation only. Tenant-scoped legacy APIs, organization/community administration, invitation issuance/revocation UI, and full workspace navigation remain separate work items.

## Release gates

- Run all migration, unit, integration, and mobile viewport tests.
- Verify migration 0031 and the Worker route in Preview D1/Worker.
- Run end-to-end tests with a dedicated test Discord application and test guild, including wrong identity, missing scope, non-member, pending member screening, expiry, revocation, replay, and concurrent acceptance.
- Confirm the production Discord redirect URI and Cloudflare variable.
- Review production migration and deployment gates separately. Do not enable the production feature flag as part of this change.
