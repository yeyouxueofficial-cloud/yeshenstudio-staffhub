const DISCORD_ID = /^\d{17,20}$/;
const DISCORD_API = "https://discord.com/api/v10";
const ADMINISTRATOR = 0x8n;
const MANAGE_GUILD = 0x20n;
const MAX_ROLES = 250;

function validRole(role, guildId) {
  return role && typeof role === "object" &&
    typeof role.id === "string" && DISCORD_ID.test(role.id) &&
    typeof role.name === "string" && role.name.length > 0 &&
    Number.isSafeInteger(role.position) && role.position >= 0 &&
    typeof role.permissions === "string" && /^\d{1,24}$/.test(role.permissions) &&
    (role.id === guildId || typeof role.managed === "boolean");
}

async function discordJson(path, token, fetchImpl) {
  const response = await fetchImpl(DISCORD_API + path, {
    method: "GET",
    redirect: "error",
    headers: { Authorization: "Bot " + token },
    signal: AbortSignal.timeout(7000)
  });
  if (response.status === 429) return { ok: false, reason: "rate_limited" };
  if (response.status === 404) return { ok: false, reason: "not_found" };
  if (!response.ok) return { ok: false, reason: "discord_unavailable" };
  try {
    return { ok: true, data: await response.json() };
  } catch {
    return { ok: false, reason: "invalid_discord_response" };
  }
}

/**
 * Restore one suspended Guild only after a live Discord check proves that the
 * active organization owner is still the Guild owner or has ADMINISTRATOR /
 * MANAGE_GUILD. Only that verified actor's community membership is restored.
 */
export async function reactivateCommunity({
  db, communityId, organizationId, actorId, botToken,
  fetchImpl = fetch, now = new Date()
}) {
  if (!db || typeof db.prepare !== "function" ||
      typeof communityId !== "string" || typeof organizationId !== "string" ||
      !DISCORD_ID.test(String(actorId || "")) ||
      typeof botToken !== "string" || botToken.length < 20 || botToken.length > 4096) {
    return Object.freeze({ ok: false, reason: "invalid_input" });
  }

  const owner = await db.prepare(
    "SELECT 1 AS ok FROM organization_memberships " +
    "WHERE organization_id=? AND discord_user_id=? AND membership_role='owner' AND status='active' LIMIT 1"
  ).bind(organizationId, actorId).first();
  if (!owner) return Object.freeze({ ok: false, reason: "organization_owner_required" });

  const community = await db.prepare(
    "SELECT discord_guild_id,status FROM communities " +
    "WHERE community_id=? AND organization_id=? LIMIT 1"
  ).bind(communityId, organizationId).first();
  if (!community || !DISCORD_ID.test(String(community.discord_guild_id || ""))) {
    return Object.freeze({ ok: false, reason: "community_unavailable" });
  }
  if (community.status !== "suspended") {
    return Object.freeze({ ok: false, reason: "community_not_suspended" });
  }

  const actorMembership = await db.prepare(
    "SELECT status FROM community_memberships " +
    "WHERE community_id=? AND organization_id=? AND discord_user_id=? LIMIT 1"
  ).bind(communityId, organizationId, actorId).first();
  if (!actorMembership || actorMembership.status !== "suspended") {
    return Object.freeze({ ok: false, reason: "owner_membership_unavailable" });
  }

  let guildResult, memberResult, rolesResult;
  try {
    [guildResult, memberResult, rolesResult] = await Promise.all([
      discordJson("/guilds/" + community.discord_guild_id, botToken, fetchImpl),
      discordJson("/guilds/" + community.discord_guild_id + "/members/" + actorId, botToken, fetchImpl),
      discordJson("/guilds/" + community.discord_guild_id + "/roles", botToken, fetchImpl)
    ]);
  } catch {
    return Object.freeze({ ok: false, reason: "discord_network_error" });
  }
  for (const result of [guildResult, memberResult, rolesResult]) {
    if (!result.ok) return Object.freeze({ ok: false, reason: result.reason });
  }

  const guild = guildResult.data;
  const member = memberResult.data;
  const roles = rolesResult.data;
  if (!guild || guild.id !== community.discord_guild_id ||
      !DISCORD_ID.test(String(guild.owner_id || "")) ||
      !member?.user || member.user.id !== actorId ||
      !Array.isArray(member.roles) || member.roles.length > MAX_ROLES ||
      !member.roles.every(id => typeof id === "string" && DISCORD_ID.test(id)) ||
      new Set(member.roles).size !== member.roles.length ||
      !Array.isArray(roles) || roles.length < 1 || roles.length > MAX_ROLES ||
      !roles.every(role => validRole(role, community.discord_guild_id)) ||
      !roles.some(role => role.id === community.discord_guild_id) ||
      new Set(roles.map(role => role.id)).size !== roles.length) {
    return Object.freeze({ ok: false, reason: "invalid_discord_response" });
  }

  let manager = guild.owner_id === actorId;
  const memberRoleIds = new Set([community.discord_guild_id, ...member.roles]);
  for (const role of roles) {
    if (!memberRoleIds.has(role.id)) continue;
    try {
      const permissions = BigInt(role.permissions);
      if ((permissions & ADMINISTRATOR) !== 0n ||
          (permissions & MANAGE_GUILD) !== 0n) manager = true;
    } catch {
      return Object.freeze({ ok: false, reason: "invalid_discord_response" });
    }
  }
  if (!manager) return Object.freeze({ ok: false, reason: "discord_manager_permission_required" });

  const timestamp = now instanceof Date ? now.toISOString() : new Date(now).toISOString();
  const nowSeconds = Math.floor(new Date(timestamp).getTime() / 1000);
  const statements = [
    // A fresh complete Discord role snapshot is authoritative. Disable the
    // previous catalogue first so removed roles cannot retain permissions.
    db.prepare(
      "UPDATE community_roles SET status='disabled',updated_at=? WHERE community_id=?"
    ).bind(timestamp, communityId),
    db.prepare(
      "UPDATE communities SET status='active',updated_at=? " +
      "WHERE community_id=? AND organization_id=? AND status='suspended' " +
      "AND EXISTS (SELECT 1 FROM organization_memberships WHERE organization_id=? " +
      "AND discord_user_id=? AND membership_role='owner' AND status='active')"
    ).bind(timestamp, communityId, organizationId, organizationId, actorId),
    db.prepare(
      "UPDATE community_memberships SET status='active',permission_version=permission_version+1," +
      "discord_role_ids_json=?,roles_checked_at=?,roles_verified_at=?,last_verified_at=?,updated_at=? " +
      "WHERE community_id=? AND organization_id=? AND discord_user_id=? AND status='suspended' " +
      "AND EXISTS (SELECT 1 FROM communities WHERE community_id=? AND status='active') " +
      "AND EXISTS (SELECT 1 FROM organization_memberships WHERE organization_id=? " +
      "AND discord_user_id=? AND membership_role='owner' AND status='active')"
    ).bind(JSON.stringify(member.roles), nowSeconds, nowSeconds, timestamp, timestamp,
      communityId, organizationId, actorId, communityId, organizationId, actorId)
  ];

  for (const role of roles) {
    statements.push(db.prepare(
      "INSERT INTO community_roles(community_id,discord_role_id,display_name,rank,status,created_at,updated_at) " +
      "VALUES(?,?,?,?, 'active',?,?) ON CONFLICT(community_id,discord_role_id) DO UPDATE SET " +
      "display_name=excluded.display_name,rank=excluded.rank,status='active',updated_at=excluded.updated_at"
    ).bind(communityId, role.id, role.name.slice(0, 100), role.position, timestamp, timestamp));
  }
  statements.push(db.prepare(
    "INSERT INTO platform_audit_events(" +
    "organization_id,community_id,actor_discord_id,action,target_type,target_id,details_json,created_at" +
    ") SELECT ?,?,?, 'community_reactivated','community',?,?,? " +
    "WHERE EXISTS (SELECT 1 FROM communities WHERE community_id=? AND organization_id=? AND status='active') " +
    "AND EXISTS (SELECT 1 FROM community_memberships WHERE community_id=? AND discord_user_id=? AND status='active')"
  ).bind(organizationId, communityId, actorId, communityId,
    JSON.stringify({ verifiedBy: "discord_api", managerRoleCount: member.roles.length,
      roleCatalogueCount: roles.length, modulesRequireExplicitReenable: true }),
    timestamp, communityId, organizationId, communityId, actorId));

  try {
    await db.batch(statements);
  } catch {
    return Object.freeze({ ok: false, reason: "database_update_failed" });
  }

  const restored = await db.prepare(
    "SELECT c.status AS community_status,cm.status AS membership_status " +
    "FROM communities c JOIN community_memberships cm ON cm.community_id=c.community_id " +
    "WHERE c.community_id=? AND cm.discord_user_id=? LIMIT 1"
  ).bind(communityId, actorId).first();
  if (restored?.community_status !== "active" || restored?.membership_status !== "active") {
    return Object.freeze({ ok: false, reason: "state_changed" });
  }

  return Object.freeze({
    ok: true, communityId, status: "active", actorId,
    actorMembership: "active", otherMemberships: "suspended",
    modules: "remain_suspended", verifiedRoleCount: member.roles.length,
    syncedRoleCount: roles.length, rolesVerifiedAt: nowSeconds
  });
}
