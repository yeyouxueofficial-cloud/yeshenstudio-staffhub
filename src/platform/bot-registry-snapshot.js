const PATH = "/api/internal/bot/registry-snapshot";
const MAX_CLOCK_SKEW_SECONDS = 60;
const MAX_SNAPSHOT_BYTES = 4 * 1024 * 1024;
const MAX_ROWS_PER_TABLE = 50000;

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, max-age=0",
      "pragma": "no-cache",
      "x-content-type-options": "nosniff",
      ...headers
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

async function hmac(secret, value) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}

async function readRows(db, sql) {
  const result = await db.prepare(sql).all();
  const rows = result?.results || [];
  if (!Array.isArray(rows) || rows.length > MAX_ROWS_PER_TABLE) {
    throw new Error("registry_snapshot_row_limit");
  }
  return rows;
}

/**
 * Authenticated read-only snapshot endpoint for the independent Nightgod Bot
 * runtime. It exposes tenant configuration and grants, never OAuth access
 * tokens, sessions, invitation hashes, or private user profile data.
 */
export async function handleBotRegistrySnapshotRequest(request, env) {
  const url = new URL(request.url);
  if (url.pathname !== PATH) return null;
  if (request.method !== "GET") return json({ error: "Not found" }, 404);

  const secret = env.BOT_REGISTRY_SYNC_SECRET;
  if (typeof secret !== "string" || secret.length < 32) {
    return json({ error: "Not found" }, 404);
  }

  const timestampText = request.headers.get("X-YeShen-Timestamp") || "";
  const nonce = request.headers.get("X-YeShen-Nonce") || "";
  const signature = request.headers.get("X-YeShen-Signature") || "";
  if (!/^\d{10}$/.test(timestampText) || !/^[a-f0-9]{32,64}$/i.test(nonce) ||
      !/^[a-f0-9]{64}$/i.test(signature)) {
    return json({ error: "Unauthorized" }, 401);
  }

  const timestamp = Number(timestampText);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(timestamp) || Math.abs(now - timestamp) > MAX_CLOCK_SKEW_SECONDS) {
    return json({ error: "Unauthorized" }, 401);
  }

  const signedRequest = [timestampText, nonce, "GET", PATH].join("\n");
  let expected;
  try {
    expected = await hmac(secret, signedRequest);
  } catch {
    return json({ error: "Service unavailable" }, 503);
  }
  if (!constantTimeEqual(expected, signature.toLowerCase())) {
    return json({ error: "Unauthorized" }, 401);
  }
  if (!env.DB || typeof env.DB.batch !== "function") {
    return json({ error: "Service unavailable" }, 503);
  }

  // Claim signed request nonces atomically to prevent replay during the
  // accepted clock-skew window. D1 failure must fail closed.
  try {
    const nonceClaim = await env.DB.batch([
      env.DB.prepare("DELETE FROM bot_registry_sync_nonces WHERE expires_at <= ?").bind(now),
      env.DB.prepare(
        "INSERT INTO bot_registry_sync_nonces(nonce, created_at, expires_at) VALUES(?, ?, ?) " +
        "ON CONFLICT(nonce) DO NOTHING"
      ).bind(nonce.toLowerCase(), now, now + MAX_CLOCK_SKEW_SECONDS * 2 + 1)
    ]);
    if (Number(nonceClaim?.[1]?.meta?.changes || 0) !== 1) {
      return json({ error: "Unauthorized" }, 401);
    }
  } catch {
    return json({ error: "Service unavailable" }, 503);
  }

  try {
    const [
      organizations,
      organizationMemberships,
      communities,
      communityMemberships,
      communityRoles,
      communityRolePermissions,
      moduleEntitlements,
      accessGrants,
      accessGrantActions
    ] = await Promise.all([
      readRows(env.DB, "SELECT organization_id, slug, display_name, status, created_at, updated_at FROM organizations ORDER BY organization_id LIMIT 50001"),
      readRows(env.DB, "SELECT organization_id, discord_user_id, membership_role, status, created_at, updated_at FROM organization_memberships ORDER BY organization_id, discord_user_id LIMIT 50001"),
      readRows(env.DB, "SELECT community_id, organization_id, discord_guild_id, display_name, status, created_at, updated_at FROM communities ORDER BY community_id LIMIT 50001"),
      readRows(env.DB, "SELECT community_id, organization_id, discord_user_id, status, permission_version, discord_role_ids_json, roles_checked_at, roles_verified_at, joined_at, last_verified_at, created_at, updated_at FROM community_memberships ORDER BY community_id, discord_user_id LIMIT 50001"),
      readRows(env.DB, "SELECT community_id, discord_role_id, display_name, rank, status, created_at, updated_at FROM community_roles ORDER BY community_id, discord_role_id LIMIT 50001"),
      readRows(env.DB, "SELECT community_id, discord_role_id, permission, granted, updated_by_discord_id, updated_at FROM community_role_permissions ORDER BY community_id, discord_role_id, permission LIMIT 50001"),
      readRows(env.DB, "SELECT community_id, module_key, status, configuration_json, starts_at, expires_at, updated_by_discord_id, updated_at FROM module_entitlements ORDER BY community_id, module_key LIMIT 50001"),
      readRows(env.DB, "SELECT grant_id, actor_discord_id, scope_type, organization_id, community_id, status, reason, granted_by_discord_id, expires_at, created_at, revoked_at FROM platform_access_grants ORDER BY grant_id LIMIT 50001"),
      readRows(env.DB, "SELECT a.grant_id, a.action FROM platform_access_grant_actions a JOIN platform_access_grants g ON g.grant_id = a.grant_id ORDER BY a.grant_id, a.action LIMIT 50001")
    ]);

    const generatedAt = Math.floor(Date.now() / 1000);
    const keyId = typeof env.BOT_REGISTRY_SYNC_KEY_ID === "string" &&
      /^[A-Za-z0-9._-]{1,64}$/.test(env.BOT_REGISTRY_SYNC_KEY_ID)
      ? env.BOT_REGISTRY_SYNC_KEY_ID
      : "staffhub-bot-registry-v1";

    const snapshot = {
      schemaVersion: 1,
      sourceRevision: String(generatedAt) + "-" + crypto.randomUUID(),
      generatedAt,
      validUntil: new Date((generatedAt + 10 * 60) * 1000).toISOString(),
      signatureKeyId: keyId,
      organizations,
      organizationMemberships,
      communities,
      communityMemberships,
      communityRoles,
      communityRolePermissions,
      moduleEntitlements,
      accessGrants,
      accessGrantActions
    };
    const body = JSON.stringify(snapshot);
    if (new TextEncoder().encode(body).byteLength > MAX_SNAPSHOT_BYTES) {
      return json({ error: "Snapshot too large" }, 413);
    }

    const responseSignature = await hmac(secret, [timestampText, nonce, body].join("\n"));
    return new Response(body, {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store, max-age=0",
        "pragma": "no-cache",
        "x-content-type-options": "nosniff",
        "x-ye-shen-snapshot-timestamp": timestampText,
        "x-ye-shen-snapshot-nonce": nonce,
        "x-ye-shen-snapshot-key-id": keyId,
        "x-ye-shen-snapshot-signature": responseSignature
      }
    });
  } catch (error) {
    console.error("bot_registry_snapshot_failed", { name: error?.name || "Error" });
    return json({ error: "Service unavailable" }, 503);
  }
}
