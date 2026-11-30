/**
 * Tenant authorization is intentionally separate from legacy role permissions.
 * A caller must supply a server-resolved context and a fully scoped resource.
 */
export function authorizeTenantResource(context, resource) {
  if (!context || context.resolution !== "verified") return false;
  if (!resource || typeof resource !== "object") return false;

  const required = ["actorId", "organizationId", "communityId", "sessionId"];
  if (required.some(key => typeof context[key] !== "string" || !context[key])) return false;
  if (typeof resource.organizationId !== "string" || !resource.organizationId) return false;
  if (typeof resource.communityId !== "string" || !resource.communityId) return false;

  return context.organizationId === resource.organizationId &&
    context.communityId === resource.communityId;
}

/**
 * Resolve an explicit platform-level exception separately from tenant membership.
 * The grant must be server-loaded, active, scoped, and attributable to an actor.
 */
export function authorizePlatformGrant(context, grant, resource, now = Date.now()) {
  if (!context || context.resolution !== "verified") return false;
  if (!grant || grant.status !== "active" || grant.actorId !== context.actorId) return false;
  if (!Number.isFinite(grant.expiresAt) || grant.expiresAt <= now) return false;
  if (!Array.isArray(grant.actions) || !grant.actions.includes(resource?.action)) return false;
  if (grant.organizationId !== resource?.organizationId) return false;
  if (grant.communityId && grant.communityId !== resource?.communityId) return false;
  return true;
}
