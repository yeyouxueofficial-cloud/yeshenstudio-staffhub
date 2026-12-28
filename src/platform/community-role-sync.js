const DISCORD_ID = /^\d{17,20}$/;
const DISCORD_API = "https://discord.com/api/v10";
const REQUEST_TIMEOUT_MS = 8000;
const MAX_ROLES = 250;

function validRole(role) {
  return role && typeof role === "object" &&
    typeof role.id === "string" && DISCORD_ID.test(role.id) &&
    typeof role.name === "string" && role.name.length > 0 &&
    Number.isSafeInteger(role.position) && role.position >= 0 &&
    typeof role.managed === "boolean";
}

export async function collectDiscordGuildRoles({
  guildId, botToken, fetchImpl = fetch
}) {
  if (!DISCORD_ID.test(String(guildId || "")) ||
      typeof botToken !== "string" || botToken.length < 20 || botToken.length > 4096 ||
      typeof fetchImpl !== "function") {
    return Object.freeze({ ok: false, reason: "invalid_input" });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;
  try {
    response = await fetchImpl("https://discord.com/api/v10/guilds/" + guildId + "/roles", {
      method: "GET",
      redirect: "error",
      headers: { Authorization: "Bot " + botToken },
      signal: controller.signal
    });
  } catch {
    return Object.freeze({ ok: false, reason: "discord_network_error" });
  } finally {
    clearTimeout(timeout);
  }

  if (response.status === 429) {
    return Object.freeze({
      ok: false,
      reason: "discord_rate_limited",
      retryAfter: response.headers?.get?.("retry-after") || null
    });
  }
  if (response.status === 401 || response.status === 403) {
    return Object.freeze({ ok: false, reason: "discord_access_denied" });
  }
  if (!response.ok) {
    return Object.freeze({
      ok: false,
      reason: response.status >= 500 ? "discord_unavailable" : "discord_api_error",
      status: response.status
    });
  }

  let roles;
  try {
    roles = await response.json();
  } catch {
    return Object.freeze({ ok: false, reason: "invalid_discord_response" });
  }
  if (!Array.isArray(roles) || roles.length < 1 || roles.length > MAX_ROLES ||
      !roles.every(validRole) ||
      !roles.some(role => role.id === guildId) ||
      new Set(roles.map(role => role.id)).size !== roles.length) {
    return Object.freeze({ ok: false, reason: "invalid_discord_response" });
  }

  return Object.freeze({
    ok: true,
    roles: Object.freeze(roles.map(role => Object.freeze({
      roleId: role.id,
      displayName: role.name.slice(0, 100),
      rank: role.position,
      managed: role.managed
    })))
  });
}

export async function syncCommunityRoles({
  db, communityId, organizationId, actorId, botToken,
  fetchImpl = fetch, now = new Date()
}) {
  if (!db || typeof db.prepare !== "function" ||
      typeof communityId !== "string" || typeof organizationId !== "string" ||
      !DISCORD_ID.test(String(actorId || ""))) {
    return Object.freeze({ ok: false, reason: "invalid_input" });
  }

  const community = await db.prepare(
    "SELECT discord_guild_id FROM communities " +
    "WHERE community_id = ? AND organization_id = ? AND status = 'active' LIMIT 1"
  ).bind(communityId, organizationId).first();
  if (!community || !DISCORD_ID.test(String(community.discord_guild_id || ""))) {
    return Object.freeze({ ok: false, reason: "community_unavailable" });
  }

  const collected = await collectDiscordGuildRoles({
    guildId: community.discord_guild_id, botToken, fetchImpl
  });
  if (!collected.ok) return collected;

  const timestamp = now instanceof Date ? now.toISOString() : new Date(now).toISOString();
  const statements = [
    db.prepare(
      "UPDATE community_roles SET status = 'disabled', updated_at = ? WHERE community_id = ?"
    ).bind(timestamp, communityId)
  ];

  for (const role of collected.roles) {
    statements.push(db.prepare(
      "INSERT INTO community_roles(" +
      "community_id, discord_role_id, display_name, rank, status, created_at, updated_at" +
      ") VALUES(?,?,?,?,'active',?,?) " +
      "ON CONFLICT(community_id, discord_role_id) DO UPDATE SET " +
      "display_name=excluded.display_name, rank=excluded.rank, " +
      "status='active', updated_at=excluded.updated_at"
    ).bind(
      communityId, role.roleId, role.displayName, role.rank, timestamp, timestamp
    ));
  }

  statements.push(db.prepare(
    "INSERT INTO platform_audit_events(" +
    "organization_id, community_id, actor_discord_id, action, target_type, target_id, details_json, created_at" +
    ") VALUES(?,?,?,?,?,?,?,?)"
  ).bind(
    organizationId, communityId, actorId, "community_roles_synced", "community",
    communityId, JSON.stringify({ syncedRoles: collected.roles.length }), timestamp
  ));

  try {
    await db.batch(statements);
  } catch {
    return Object.freeze({ ok: false, reason: "database_update_failed" });
  }

  const disabled = await db.prepare(
    "SELECT COUNT(*) AS count FROM community_roles WHERE community_id = ? AND status = 'disabled'"
  ).bind(communityId).first();

  return Object.freeze({
    ok: true,
    syncedRoles: collected.roles.length,
    disabledRoles: Number(disabled?.count || 0),
    guildId: community.discord_guild_id
  });
}
