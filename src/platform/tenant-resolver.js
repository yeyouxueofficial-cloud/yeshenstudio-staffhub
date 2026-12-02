import { createResolvedRequestContext } from "./request-context.js";

const DISCORD_ID = /^\d{17,20}$/;
const OPAQUE_ID = /^[A-Za-z0-9._:-]{1,128}$/;

/**
 * Resolve a client-selected community only after joining active server-side
 * community and organization memberships. The selector is never proof of access.
 * The session must already have been validated by the authentication layer.
 */
export async function resolveTenantContext(db, {
  actorId,
  sessionId,
  communityId,
  nowSeconds = Math.floor(Date.now() / 1000),
  maxRoleAgeSeconds = 15 * 60
}) {
  if (typeof actorId !== "string" || !DISCORD_ID.test(actorId)) return null;
  if (typeof sessionId !== "string" || !OPAQUE_ID.test(sessionId)) return null;
  if (typeof communityId !== "string" || !OPAQUE_ID.test(communityId)) return null;

  const row = await db.prepare(`
    SELECT
      cm.community_id,
      cm.organization_id,
      cm.permission_version,
      cm.discord_role_ids_json,
      cm.roles_verified_at,
      COALESCE((
        SELECT json_group_array(permission)
        FROM (
          SELECT DISTINCT crp.permission AS permission
          FROM json_each(cm.discord_role_ids_json) AS role
          JOIN community_roles cr
            ON cr.community_id = cm.community_id
           AND cr.discord_role_id = CAST(role.value AS TEXT)
           AND cr.status = 'active'
          JOIN community_role_permissions crp
            ON crp.community_id = cr.community_id
           AND crp.discord_role_id = cr.discord_role_id
           AND crp.granted = 1
        )
      ), '[]') AS effective_permissions_json
    FROM community_memberships cm
    JOIN communities c
      ON c.community_id = cm.community_id
     AND c.organization_id = cm.organization_id
     AND c.status = 'active'
    JOIN organizations o
      ON o.organization_id = cm.organization_id
     AND o.status = 'active'
    JOIN organization_memberships om
      ON om.organization_id = cm.organization_id
     AND om.discord_user_id = cm.discord_user_id
     AND om.status = 'active'
    WHERE cm.community_id = ?
      AND cm.discord_user_id = ?
      AND cm.status = 'active'
    LIMIT 1
  `).bind(communityId, actorId).first();

  if (!row) return null;
  const rolesVerifiedAt = Number(row.roles_verified_at || 0);
  if (!Number.isSafeInteger(nowSeconds) || !Number.isSafeInteger(maxRoleAgeSeconds) ||
      maxRoleAgeSeconds < 1 || rolesVerifiedAt <= 0 ||
      rolesVerifiedAt > nowSeconds + 60 ||
      nowSeconds - rolesVerifiedAt > maxRoleAgeSeconds) return null;

  let roleIds;
  let permissionValues;
  try {
    roleIds = JSON.parse(row.discord_role_ids_json || "[]");
    permissionValues = JSON.parse(row.effective_permissions_json || "[]");
  } catch {
    return null;
  }
  if (!Array.isArray(roleIds) || !roleIds.every(id => typeof id === "string" && DISCORD_ID.test(id))) {
    return null;
  }
  if (!Array.isArray(permissionValues) ||
      !permissionValues.every(permission => typeof permission === "string" && permission.length > 0)) {
    return null;
  }

  const context = createResolvedRequestContext({
    actorId,
    organizationId: row.organization_id,
    communityId: row.community_id,
    sessionId,
    permissionVersion: Number(row.permission_version)
  });

  return Object.freeze({
    context,
    roleIds: Object.freeze(roleIds.slice()),
    permissions: Object.freeze([...new Set(permissionValues)])
  });
}

/**
 * List only communities for which the authenticated actor has active membership
 * in both the organization and the community. This list is navigation data only.
 */
export async function listAvailableTenants(db, actorId) {
  if (typeof actorId !== "string" || !DISCORD_ID.test(actorId)) return [];

  const result = await db.prepare(`
    SELECT
      c.community_id,
      c.organization_id,
      c.discord_guild_id,
      c.display_name AS community_name,
      o.slug AS organization_slug,
      o.display_name AS organization_name
    FROM community_memberships cm
    JOIN communities c
      ON c.community_id = cm.community_id
     AND c.organization_id = cm.organization_id
     AND c.status = 'active'
    JOIN organizations o
      ON o.organization_id = cm.organization_id
     AND o.status = 'active'
    JOIN organization_memberships om
      ON om.organization_id = cm.organization_id
     AND om.discord_user_id = cm.discord_user_id
     AND om.status = 'active'
    WHERE cm.discord_user_id = ?
      AND cm.status = 'active'
    ORDER BY o.display_name COLLATE NOCASE, c.display_name COLLATE NOCASE, c.community_id
  `).bind(actorId).all();

  return (result?.results || []).map(row => Object.freeze({
    communityId: row.community_id,
    organizationId: row.organization_id,
    discordGuildId: row.discord_guild_id,
    communityName: row.community_name,
    organizationSlug: row.organization_slug,
    organizationName: row.organization_name
  }));
}

/**
 * Platform landing data: include organization memberships even when an
 * organization has not assigned any communities yet.
 */
export async function listAvailableWorkspaces(db, actorId) {
  if (typeof actorId !== "string" || !DISCORD_ID.test(actorId)) return [];

  const result = await db.prepare(`
    SELECT
      o.organization_id,
      o.slug AS organization_slug,
      o.display_name AS organization_name,
      om.membership_role,
      c.community_id,
      c.discord_guild_id,
      c.display_name AS community_name
    FROM organization_memberships om
    JOIN organizations o
      ON o.organization_id = om.organization_id
     AND o.status = 'active'
    LEFT JOIN community_memberships cm
      ON cm.organization_id = om.organization_id
     AND cm.discord_user_id = om.discord_user_id
     AND cm.status = 'active'
    LEFT JOIN communities c
      ON c.community_id = cm.community_id
     AND c.organization_id = cm.organization_id
     AND c.status = 'active'
    WHERE om.discord_user_id = ? AND om.status = 'active'
    ORDER BY o.display_name COLLATE NOCASE, c.display_name COLLATE NOCASE, c.community_id
  `).bind(actorId).all();

  const organizations = new Map();
  for (const row of result?.results || []) {
    let organization = organizations.get(row.organization_id);
    if (!organization) {
      organization = {
        organizationId: row.organization_id,
        slug: row.organization_slug,
        displayName: row.organization_name,
        membershipRole: row.membership_role,
        communities: []
      };
      organizations.set(row.organization_id, organization);
    }
    if (row.community_id) {
      organization.communities.push({
        communityId: row.community_id,
        discordGuildId: row.discord_guild_id,
        displayName: row.community_name
      });
    }
  }
  return [...organizations.values()].map(item => Object.freeze({
    ...item,
    communities: Object.freeze(item.communities.map(community => Object.freeze(community)))
  }));
}
