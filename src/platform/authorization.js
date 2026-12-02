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
 * Evaluate a server-loaded, actor-bound and time-limited exception.
 * Scope must be explicit: platform, organization, or one community.
 */
export function authorizePlatformGrant(context, grant, resource, now = Date.now()) {
  if (!context || context.resolution !== "verified") return false;
  if (!resource || typeof resource !== "object") return false;
  if (typeof resource.action !== "string" || !resource.action) return false;
  if (typeof resource.organizationId !== "string" || !resource.organizationId) return false;
  if (typeof resource.communityId !== "string" || !resource.communityId) return false;
  if (!grant || grant.status !== "active" || grant.actorId !== context.actorId) return false;
  if (!Number.isSafeInteger(grant.expiresAt) || grant.expiresAt <= now) return false;
  if (!Array.isArray(grant.actions) || !grant.actions.every(action => typeof action === "string")) return false;
  if (!grant.actions.includes(resource.action)) return false;

  if (grant.scopeType === "platform") {
    return grant.organizationId === null && grant.communityId === null;
  }
  if (grant.scopeType === "organization") {
    return grant.organizationId === resource.organizationId && grant.communityId === null;
  }
  if (grant.scopeType === "community") {
    return grant.organizationId === resource.organizationId &&
      grant.communityId === resource.communityId;
  }
  return false;
}
