const PATH = "/api/internal/bot/community-install";
const MAX_CLOCK_SKEW_SECONDS = 60;
const MAX_BODY_BYTES = 4096;
const DISCORD_ID = /^\d{17,20}$/;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, max-age=0",
      "pragma": "no-cache",
      "x-content-type-options": "nosniff"
    }
  });
}

function hex(bytes) {
  return [...new Uint8Array(bytes)].map(value => value.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

async function digest(value) {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

async function hmac(secret, value) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}

async function boundedBody(request) {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    try { await reader.cancel(); } catch {}
    return null;
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

async function claimNonce(db, nonce, now) {
  if (!db || typeof db.batch !== "function") return null;
  try {
    const result = await db.batch([
      db.prepare("DELETE FROM bot_registry_sync_nonces WHERE expires_at <= ?").bind(now),
      db.prepare(
        "INSERT INTO bot_registry_sync_nonces(nonce, created_at, expires_at) " +
        "VALUES(?, ?, ?) ON CONFLICT(nonce) DO NOTHING"
      ).bind(nonce, now, now + MAX_CLOCK_SKEW_SECONDS * 2 + 1)
    ]);
    return Number(result?.[1]?.meta?.changes || 0) === 1;
  } catch {
    return null;
  }
}

function validDiscordRoles(roles, guildId) {
  if (!Array.isArray(roles) || roles.length < 1 || roles.length > 250) return false;
  const seen = new Set();
  for (const role of roles) {
    if (!role || !DISCORD_ID.test(role.id || "") || seen.has(role.id) ||
        typeof role.name !== "string" || !role.name.trim() || role.name.length > 100 ||
        !Number.isSafeInteger(role.position) || role.position < 0 ||
        typeof role.permissions !== "string" || !/^\d{1,24}$/.test(role.permissions)) return false;
    try { BigInt(role.permissions); } catch { return false; }
    seen.add(role.id);
  }
  return seen.has(guildId);
}

async function fetchDiscordJson(fetchImpl, token, path) {
  let response;
  try {
    response = await fetchImpl("https://discord.com/api/v10" + path, {
      method: "GET",
      redirect: "error",
      headers: { Authorization: "Bot " + token, Accept: "application/json" },
      signal: AbortSignal.timeout(8000)
    });
  } catch {
    return { ok: false, reason: "discord_network_error" };
  }
  if (response.status === 429) return { ok: false, reason: "discord_rate_limited" };
  if (!response.ok) {
    return {
      ok: false,
      reason: response.status === 404 ? "discord_guild_or_member_not_found" : "discord_api_rejected",
      status: response.status
    };
  }
  try {
    return { ok: true, data: await response.json() };
  } catch {
    return { ok: false, reason: "discord_invalid_response" };
  }
}

/**
 * A Bot-authenticated installation request is not by itself proof that its
 * actor can administer a Guild. Re-check the Guild, member and role permissions
 * against Discord before creating any canonical tenant rows.
 */
export async function handleBotCommunityInstallRequest(request, env, {
  fetchImpl = fetch,
  nowSeconds = Math.floor(Date.now() / 1000)
} = {}) {
  const url = new URL(request.url);
  if (url.pathname !== PATH) return null;
  if (request.method !== "POST") return json({ error: "Not found" }, 404);

  const secret = env?.BOT_REGISTRY_SYNC_SECRET;
  if (typeof secret !== "string" || secret.length < 32) {
    return json({ error: "Not found" }, 404);
  }

  const timestampText = request.headers.get("X-YeShen-Timestamp") || "";
  const nonce = request.headers.get("X-YeShen-Nonce") || "";
  const signature = request.headers.get("X-YeShen-Signature") || "";
  if (!/^\d{10}$/.test(timestampText) ||
      !/^[a-f0-9]{32,64}$/i.test(nonce) ||
      !/^[a-f0-9]{64}$/i.test(signature)) {
    return json({ error: "Unauthorized" }, 401);
  }

  const timestamp = Number(timestampText);
  if (!Number.isSafeInteger(timestamp) ||
      Math.abs(nowSeconds - timestamp) > MAX_CLOCK_SKEW_SECONDS) {
    return json({ error: "Unauthorized" }, 401);
  }

  const body = await boundedBody(request);
  if (body === null) return json({ error: "Payload too large or invalid" }, 413);

  let expected;
  try {
    const bodyHash = await digest(body);
    expected = await hmac(secret, [
      timestampText, nonce.toLowerCase(), "POST", PATH, bodyHash
    ].join("\n"));
  } catch {
    return json({ error: "Service unavailable" }, 503);
  }
  if (!constantTimeEqual(expected, signature.toLowerCase())) {
    return json({ error: "Unauthorized" }, 401);
  }
  if (!env.DB || typeof env.DB.prepare !== "function") {
    return json({ error: "Service unavailable" }, 503);
  }
  const nonceClaim = await claimNonce(env.DB, nonce.toLowerCase(), nowSeconds);
  if (nonceClaim === null) return json({ error: "Service unavailable" }, 503);
  if (!nonceClaim) return json({ error: "Unauthorized" }, 401);

  let payload;
  try { payload = JSON.parse(body); } catch { return json({ error: "Invalid JSON" }, 400); }
  if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
      Object.keys(payload).some(key => !["guildId", "actorId", "organizationId"].includes(key)) ||
      !["guildId", "actorId"].every(key => Object.hasOwn(payload, key)) ||
      ![2, 3].includes(Object.keys(payload).length) ||
      !DISCORD_ID.test(payload.guildId || "") ||
      !DISCORD_ID.test(payload.actorId || "") ||
      (Object.hasOwn(payload, "organizationId") &&
        (typeof payload.organizationId !== "string" ||
         !/^[A-Za-z0-9._:-]{1,128}$/.test(payload.organizationId)))) {
    return json({ error: "Invalid installation request" }, 400);
  }

  if (typeof env.DISCORD_BOT_TOKEN !== "string" || env.DISCORD_BOT_TOKEN.length < 20) {
    return json({ error: "Discord verification unavailable" }, 503);
  }

  const guildId = payload.guildId;
  const actorId = payload.actorId;
  const [guildResult, rolesResult, memberResult] = await Promise.all([
    fetchDiscordJson(fetchImpl, env.DISCORD_BOT_TOKEN, "/guilds/" + guildId + "?with_counts=true"),
    fetchDiscordJson(fetchImpl, env.DISCORD_BOT_TOKEN, "/guilds/" + guildId + "/roles"),
    fetchDiscordJson(fetchImpl, env.DISCORD_BOT_TOKEN, "/guilds/" + guildId + "/members/" + actorId)
  ]);
  for (const result of [guildResult, rolesResult, memberResult]) {
    if (!result.ok) {
      const status = result.reason === "discord_rate_limited" ? 429
        : result.reason === "discord_guild_or_member_not_found" ? 403 : 502;
      return json({ error: "Unable to verify Discord Guild administration", reason: result.reason }, status);
    }
  }

  const guild = guildResult.data;
  const roles = rolesResult.data;
  const member = memberResult.data;
  if (!guild || guild.id !== guildId || !DISCORD_ID.test(guild.owner_id || "") ||
      typeof guild.name !== "string" || !guild.name.trim() || guild.name.length > 120 ||
      !member?.user || member.user.id !== actorId ||
      !Array.isArray(member.roles) ||
      !member.roles.every(roleId => DISCORD_ID.test(roleId)) ||
      new Set(member.roles).size !== member.roles.length ||
      !validDiscordRoles(roles, guildId)) {
    return json({ error: "Discord returned inconsistent Guild data" }, 502);
  }

  const rolesById = new Map(roles.map(role => [role.id, role]));
  if (member.roles.some(roleId => !rolesById.has(roleId))) {
    return json({ error: "Discord member roles do not match the Guild role catalogue" }, 502);
  }

  const guildOwner = guild.owner_id === actorId;
  const managementBits = 8n | 32n; // ADMINISTRATOR | MANAGE_GUILD
  const privilegedRoleIds = member.roles.filter(roleId =>
    (BigInt(rolesById.get(roleId).permissions) & managementBits) !== 0n
  );
  if (!guildOwner && privilegedRoleIds.length === 0) {
    return json({ error: "Guild owner or Manage Server permission is required" }, 403);
  }

  const existing = await env.DB.prepare(
    "SELECT organization_id, community_id FROM communities WHERE discord_guild_id = ? LIMIT 1"
  ).bind(guildId).first();
  if (existing) {
    return json({ error: "This Discord Guild is already registered", reason: "already_registered" }, 409);
  }

  // Attaching a second Guild is a distinct, explicitly authorized operation:
  // the actor must be an active owner of the target organization as well as
  // independently verified by Discord as a Guild owner/administrator.
  const targetOrganizationId = payload.organizationId || null;
  if (targetOrganizationId) {
    const owner = await env.DB.prepare(
      "SELECT o.organization_id FROM organizations o " +
      "JOIN organization_memberships om ON om.organization_id = o.organization_id " +
      "WHERE o.organization_id = ? AND o.status = 'active' " +
      "AND om.discord_user_id = ? AND om.membership_role = 'owner' AND om.status = 'active' LIMIT 1"
    ).bind(targetOrganizationId, actorId).first();
    if (!owner) {
      return json({ error: "Active organization owner authorization is required", reason: "organization_owner_required" }, 403);
    }
  }

  const nowISO = new Date(nowSeconds * 1000).toISOString();
  const organizationId = targetOrganizationId || ("org_" + crypto.randomUUID().replaceAll("-", ""));
  const communityId = "community_" + crypto.randomUUID().replaceAll("-", "");
  const slug = "guild-" + guildId;
  const roleIds = [...new Set(member.roles)].sort();
  const membershipRolesJson = JSON.stringify(roleIds);
  const roleRows = roles.map(role => ({
    roleId: role.id,
    name: role.name.slice(0, 100),
    position: role.position,
    permissions: BigInt(role.permissions)
  }));
  const permissionRoleRows = roleRows.filter(role =>
    roleIds.includes(role.roleId) && (role.permissions & managementBits) !== 0n
  );

  const statements = [
    ...(!targetOrganizationId ? [
      env.DB.prepare(
        "INSERT INTO organizations(organization_id,slug,display_name,status,created_at,updated_at) " +
        "VALUES(?,?,?,'active',?,?)"
      ).bind(organizationId, slug, guild.name.trim().slice(0, 120), nowISO, nowISO),
      env.DB.prepare(
        "INSERT INTO organization_memberships(organization_id,discord_user_id,membership_role,status,created_at,updated_at) " +
        "VALUES(?,?,'owner','active',?,?)"
      ).bind(organizationId, actorId, nowISO, nowISO)
    ] : []),
    env.DB.prepare(
      "INSERT INTO communities(community_id,organization_id,discord_guild_id,display_name,status,created_at,updated_at) " +
      "VALUES(?,?,?,?,'active',?,?)"
    ).bind(communityId, organizationId, guildId, guild.name.trim().slice(0, 120), nowISO, nowISO),
    env.DB.prepare(
      "INSERT INTO community_memberships(" +
      "community_id,organization_id,discord_user_id,status,permission_version,discord_role_ids_json," +
      "roles_checked_at,roles_verified_at,joined_at,last_verified_at,created_at,updated_at" +
      ") VALUES(?,?,?,'active',1,?,?,?,?,?,?,?)"
    ).bind(
      communityId, organizationId, actorId, membershipRolesJson,
      nowSeconds, nowSeconds, nowISO, nowISO, nowISO, nowISO
    ),
    ...roleRows.map(role => env.DB.prepare(
      "INSERT INTO community_roles(community_id,discord_role_id,display_name,rank,status,created_at,updated_at) " +
      "VALUES(?,?,?,?,'active',?,?)"
    ).bind(communityId, role.roleId, role.name || "Role", role.position, nowISO, nowISO)),
    ...permissionRoleRows.map(role => env.DB.prepare(
      "INSERT INTO community_role_permissions(" +
      "community_id,discord_role_id,permission,granted,updated_by_discord_id,updated_at" +
      ") VALUES(?,?,'support.tickets.manage',1,?,?)"
    ).bind(communityId, role.roleId, actorId, nowISO)),
    env.DB.prepare(
      "INSERT INTO module_entitlements(" +
      "community_id,module_key,status,configuration_json,starts_at,expires_at,updated_by_discord_id,updated_at" +
      ") VALUES(?,'support','disabled','{}',NULL,NULL,?,?)"
    ).bind(communityId, actorId, nowISO),
    env.DB.prepare(
      "INSERT INTO platform_audit_events(" +
      "organization_id,community_id,actor_discord_id,action,target_type,target_id,details_json,created_at" +
      ") VALUES(?,?,?,?,'discord_guild',?,?,?)"
    ).bind(
      organizationId, communityId, actorId,
      targetOrganizationId ? "community_attached" : "community_installed",
      guildId,
      JSON.stringify({
        guildName: guild.name.trim().slice(0, 120),
        createdBy: targetOrganizationId ? "signed_bot_attach" : "signed_bot_install",
        organizationAttach: Boolean(targetOrganizationId),
        ownerVerified: guildOwner,
        privilegedRoles: privilegedRoleIds
      }), nowISO
    )
  ];

  try {
    await env.DB.batch(statements);
  } catch (error) {
    const raced = await env.DB.prepare(
      "SELECT organization_id, community_id FROM communities WHERE discord_guild_id = ? LIMIT 1"
    ).bind(guildId).first().catch(() => null);
    if (raced) return json({ error: "This Discord Guild is already registered", reason: "already_registered" }, 409);
    console.error("bot_community_install_failed", { name: error?.name || "Error" });
    return json({ error: "Unable to create the community workspace" }, 500);
  }

  return json({
    ok: true,
    organizationId,
    communityId,
    guildId,
    guildName: guild.name.trim().slice(0, 120),
    supportModuleStatus: "disabled",
    organizationAttached: Boolean(targetOrganizationId)
  }, 201);
}
