const DISCORD_SNOWFLAKE = /^\d{17,20}$/;
const OPAQUE_ID = /^[A-Za-z0-9._:-]{1,128}$/;

/**
 * Build a tenant context only from server-resolved identity and membership data.
 * Never pass request query/body/header tenant selectors to this function.
 */
export function createResolvedRequestContext({
  actorId,
  organizationId,
  communityId,
  sessionId,
  permissionVersion = 0
}) {
  if (typeof actorId !== "string" || !DISCORD_SNOWFLAKE.test(actorId)) {
    throw new TypeError("A verified Discord actor ID is required");
  }
  if (typeof organizationId !== "string" || !OPAQUE_ID.test(organizationId)) {
    throw new TypeError("A verified organization ID is required");
  }
  if (typeof communityId !== "string" || !OPAQUE_ID.test(communityId)) {
    throw new TypeError("A verified community ID is required");
  }
  if (typeof sessionId !== "string" || !OPAQUE_ID.test(sessionId)) {
    throw new TypeError("A verified session reference is required");
  }
  if (!Number.isSafeInteger(permissionVersion) || permissionVersion < 0) {
    throw new TypeError("A valid permission version is required");
  }

  return Object.freeze({
    actorId,
    organizationId,
    communityId,
    sessionId,
    permissionVersion,
    resolution: "verified"
  });
}

/**
 * Transitional adapter for the existing single-guild deployment.
 * It deliberately does not invent an organization membership.
 * Contexts from this adapter are not eligible for tenant-scoped authorization.
 */
export function createLegacyCommunityContext({ actorId, configuredGuildId }) {
  if (typeof actorId !== "string" || !DISCORD_SNOWFLAKE.test(actorId)) {
    throw new TypeError("A verified Discord actor ID is required");
  }
  if (typeof configuredGuildId !== "string" || !DISCORD_SNOWFLAKE.test(configuredGuildId)) {
    throw new TypeError("A server-configured Discord community ID is required");
  }

  return Object.freeze({
    actorId,
    organizationId: null,
    communityId: configuredGuildId,
    sessionId: null,
    permissionVersion: 0,
    resolution: "legacy-unmapped"
  });
}
