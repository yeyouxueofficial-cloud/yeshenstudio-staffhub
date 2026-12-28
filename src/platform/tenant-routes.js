import {
  listAvailableTenants,
  listAvailableWorkspaces,
  resolveTenantContext
} from "./tenant-resolver.js";
import { syncCommunityStaff } from "./community-staff-sync.js";
import { reactivateCommunity } from "./community-reactivation.js";

const nowISO = () => new Date().toISOString();

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers
    }
  });
}

function parseCookies(header = "") {
  const result = {};
  const seen = new Set();
  const duplicates = new Set();
  for (const part of header.split(";")) {
    const item = part.trim();
    if (!item) continue;
    const index = item.indexOf("=");
    if (index <= 0) continue;
    const name = item.slice(0, index);
    if (duplicates.has(name)) continue;
    if (seen.has(name)) {
      // Never let request ordering choose which tenant/session cookie wins.
      delete result[name];
      duplicates.add(name);
      result[name] = null;
      continue;
    }
    seen.add(name);
    try {
      result[name] = decodeURIComponent(item.slice(index + 1));
    } catch {
      // An invalid encoded selector remains explicitly invalid, not absent.
      result[name] = null;
    }
  }
  return result;
}

async function isOrganizationOwner(db, organizationId, actorId) {
  const membership = await db.prepare(
    "SELECT membership_role FROM organization_memberships " +
    "WHERE organization_id = ? AND discord_user_id = ? AND status = 'active' LIMIT 1"
  ).bind(organizationId, actorId).first();
  return membership?.membership_role === "owner";
}

function cookie(name, value, maxAge, secure = true) {
  return `${name}=${encodeURIComponent(value)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}

/**
 * Handles tenant navigation only after the caller has validated the platform
 * session. The community cookie is an untrusted selector; every request
 * re-resolves active organization and community membership from D1.
 */
export async function handlePlatformTenantRoutes(request, env, session, secure = true) {
  if (!session || typeof session.actorId !== "string" || typeof session.sessionId !== "string") {
    return json({ error: "請先登入。" }, 401);
  }
  const url = new URL(request.url);

  if (url.pathname === "/api/platform/workspace" && request.method === "GET") {
    const organizations = await listAvailableWorkspaces(env.DB, session.actorId);
    return json({ organizations });
  }

  if (url.pathname === "/api/platform/tenants" && request.method === "GET") {
    const tenants = await listAvailableTenants(env.DB, session.actorId);
    return json({ tenants });
  }

  if (url.pathname === "/api/platform/tenant/select" && request.method === "POST") {
    let data;
    try {
      data = await request.json();
    } catch {
      return json({ error: "提交資料格式不正確。" }, 400);
    }
    const communityId = typeof data?.communityId === "string" ? data.communityId : "";
    const resolved = await resolveTenantContext(env.DB, {
      actorId: session.actorId,
      sessionId: session.sessionId,
      communityId
    });
    if (!resolved) return json({ error: "沒有該社群的有效存取權，或身分組核實已過期。" }, 403);

    return json({
      ok: true,
      tenant: {
        organizationId: resolved.context.organizationId,
        communityId: resolved.context.communityId
      },
      permissions: [...resolved.permissions]
    }, 200, {
      "set-cookie": cookie("ng_community", communityId, 60 * 60 * 12, secure)
    });
  }

  if (url.pathname === "/api/platform/tenant/context" && request.method === "GET") {
    const communityId = parseCookies(request.headers.get("Cookie") || "").ng_community;
    if (!communityId) return json({ error: "尚未選擇社群。" }, 409);

    const resolved = await resolveTenantContext(env.DB, {
      actorId: session.actorId,
      sessionId: session.sessionId,
      communityId
    });
    if (!resolved) {
      return json({ error: "社群存取已失效，請重新選擇。" }, 403, {
        "set-cookie": cookie("ng_community", "", 0, secure)
      });
    }

    return json({
      tenant: {
        organizationId: resolved.context.organizationId,
        communityId: resolved.context.communityId
      },
      permissions: [...resolved.permissions],
      isOrganizationOwner: await isOrganizationOwner(
        env.DB, resolved.context.organizationId, resolved.context.actorId
      )
    });
  }

  // Organization membership is a distinct access boundary from any one
  // community. Recovery is therefore explicit and organization-owner-only.
  if (url.pathname === "/api/platform/organization/members" && request.method === "GET") {
    const communityId = parseCookies(request.headers.get("Cookie") || "").ng_community;
    if (!communityId) return json({ error: "尚未選擇社群。" }, 409);
    const resolved = await resolveTenantContext(env.DB, {
      actorId: session.actorId, sessionId: session.sessionId, communityId
    });
    if (!resolved) return json({ error: "社群存取已失效，請重新選擇。" }, 403);
    if (!(await isOrganizationOwner(env.DB, resolved.context.organizationId, resolved.context.actorId))) {
      return json({ error: "只有組織擁有人可以管理組織成員。" }, 403);
    }
    const requestedLimit = url.searchParams.has("limit") ? Number(url.searchParams.get("limit")) : 50;
    if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100) {
      return json({ error: "分頁筆數必須介乎 1 至 100。" }, 400);
    }
    const after = url.searchParams.get("after");
    let cursorRank = null;
    let cursorId = null;
    if (after !== null) {
      const cursorMatch = after.match(/^(owner|admin|member):(\d{17,20})$/);
      if (!cursorMatch) return json({ error: "組織成員分頁游標無效。" }, 400);
      cursorRank = { owner: 0, admin: 1, member: 2 }[cursorMatch[1]];
      cursorId = cursorMatch[2];
    }
    const cursorClause = after === null ? "" :
      "AND (CASE om.membership_role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END > ? " +
      "OR (CASE om.membership_role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END = ? " +
      "AND om.discord_user_id > ?)) ";
    const query = env.DB.prepare(
      "SELECT om.discord_user_id, om.membership_role, om.status, om.created_at, om.updated_at, " +
      "COUNT(CASE WHEN om.status = 'active' AND cm.status = 'active' THEN cm.community_id END) AS community_count " +
      "FROM organization_memberships om LEFT JOIN community_memberships cm " +
      "ON cm.organization_id = om.organization_id AND cm.discord_user_id = om.discord_user_id " +
      "AND cm.status = 'active' " +
      "WHERE om.organization_id = ? " + cursorClause +
      "GROUP BY om.organization_id, om.discord_user_id, om.membership_role, om.status, om.created_at, om.updated_at " +
      "ORDER BY CASE om.membership_role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, om.discord_user_id " +
      "LIMIT ?"
    );
    const rows = after === null
      ? await query.bind(resolved.context.organizationId, requestedLimit + 1).all()
      : await query.bind(resolved.context.organizationId, cursorRank, cursorRank, cursorId, requestedLimit + 1).all();
    const pageRows = rows?.results || [];
    const hasMore = pageRows.length > requestedLimit;
    const members = pageRows.slice(0, requestedLimit).map(row => ({
      discordUserId: row.discord_user_id,
      organizationRole: row.membership_role,
      status: row.status,
      activeCommunityCount: Number(row.community_count || 0),
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }));
    const last = members[members.length - 1];
    return json({
      tenant: { organizationId: resolved.context.organizationId },
      members,
      nextCursor: hasMore && last ? last.organizationRole + ":" + last.discordUserId : null
    });
  }

  const organizationMemberRestoreMatch = url.pathname.match(
    /^\/api\/platform\/organization\/members\/(\d{17,20})\/restore$/
  );
  if (organizationMemberRestoreMatch && request.method === "POST") {
    const communityId = parseCookies(request.headers.get("Cookie") || "").ng_community;
    if (!communityId) return json({ error: "尚未選擇社群。" }, 409);
    const resolved = await resolveTenantContext(env.DB, {
      actorId: session.actorId, sessionId: session.sessionId, communityId
    });
    if (!resolved) return json({ error: "社群存取已失效，請重新選擇。" }, 403);
    if (!(await isOrganizationOwner(env.DB, resolved.context.organizationId, resolved.context.actorId))) {
      return json({ error: "只有組織擁有人可以恢復組織成員存取權。" }, 403);
    }
    const targetId = organizationMemberRestoreMatch[1];
    const target = await env.DB.prepare(
      "SELECT membership_role, status FROM organization_memberships " +
      "WHERE organization_id = ? AND discord_user_id = ? LIMIT 1"
    ).bind(resolved.context.organizationId, targetId).first();
    if (!target) return json({ error: "找不到此組織成員。" }, 404);
    if (target.membership_role === "owner") {
      return json({ error: "不能透過成員復權流程修改組織擁有人的存取權。" }, 409);
    }
    if (target.status === "active") {
      return json({ error: "此組織成員目前已有效，無需恢復。" }, 409);
    }
    const timestamp = nowISO();
    try {
      const writes = await env.DB.batch([
        env.DB.prepare(
          "UPDATE organization_memberships SET status='active', updated_at=? " +
          "WHERE organization_id=? AND discord_user_id=? AND status IN ('suspended','removed') " +
          "AND membership_role <> 'owner'"
        ).bind(timestamp, resolved.context.organizationId, targetId),
        env.DB.prepare(
          "UPDATE community_memberships SET status='suspended', " +
          "permission_version=permission_version+1, updated_at=? " +
          "WHERE organization_id=? AND discord_user_id=? AND status='active'"
        ).bind(timestamp, resolved.context.organizationId, targetId),
        env.DB.prepare(
          "INSERT INTO platform_audit_events(" +
          "organization_id,community_id,actor_discord_id,action,target_type,target_id,details_json,created_at" +
          ") SELECT ?,NULL,?,'organization_member_access_restored','discord_user',?,?,? " +
          "WHERE EXISTS (SELECT 1 FROM organization_memberships " +
          "WHERE organization_id=? AND discord_user_id=? AND status='active')"
        ).bind(
          resolved.context.organizationId, resolved.context.actorId, targetId,
          JSON.stringify({ previousStatus: target.status, restoredBy: "organization_owner" }), timestamp,
          resolved.context.organizationId, targetId
        )
      ]);
      const restored = await env.DB.prepare(
        "SELECT status FROM organization_memberships " +
        "WHERE organization_id = ? AND discord_user_id = ? LIMIT 1"
      ).bind(resolved.context.organizationId, targetId).first();
      if (restored?.status !== "active") {
        return json({ error: "組織成員狀態已變更，請重新載入後再試。" }, 409);
      }
    } catch {
      return json({ error: "組織存取權未能恢復，請稍後重試。" }, 500);
    }
    return json({ ok: true, discordUserId: targetId, status: "active",
      communityAccess: "suspended_requires_reverification" });
  }

  // Restoration is deliberately separate from suspension. The actor must
  // enter through an active sibling community, remain an active organization
  // owner, and pass a fresh Discord Guild/member/permission verification.
  if (url.pathname === "/api/platform/organization/communities/reactivate" &&
      request.method === "POST") {
    const selectedCommunityId = parseCookies(request.headers.get("Cookie") || "").ng_community;
    if (!selectedCommunityId) return json({ error: "尚未選擇社群。" }, 409);
    const resolved = await resolveTenantContext(env.DB, {
      actorId: session.actorId, sessionId: session.sessionId,
      communityId: selectedCommunityId
    });
    if (!resolved) return json({ error: "社群存取已失效，請重新選擇。" }, 403);
    if (!(await isOrganizationOwner(env.DB, resolved.context.organizationId, resolved.context.actorId))) {
      return json({ error: "只有組織擁有人可以恢復 Discord 社群。" }, 403);
    }
    let data;
    try {
      data = await request.json();
    } catch {
      return json({ error: "提交資料格式不正確。" }, 400);
    }
    const targetCommunityId = typeof data?.communityId === "string" ? data.communityId.trim() : "";
    if (!targetCommunityId || targetCommunityId.length > 128 ||
        Object.keys(data || {}).some(key => key !== "communityId")) {
      return json({ error: "請提供有效的目標社群 ID。" }, 400);
    }
    if (typeof env.DISCORD_BOT_TOKEN !== "string" || env.DISCORD_BOT_TOKEN.length < 20) {
      return json({ error: "Discord Bot 尚未完成設定，暫時無法核實 Guild 擁有人權限。" }, 503);
    }

    const result = await reactivateCommunity({
      db: env.DB,
      communityId: targetCommunityId,
      organizationId: resolved.context.organizationId,
      actorId: resolved.context.actorId,
      botToken: env.DISCORD_BOT_TOKEN
    });
    if (!result.ok) {
      const status = result.reason === "organization_owner_required" ||
        result.reason === "discord_manager_permission_required" ? 403
        : result.reason === "community_unavailable" || result.reason === "not_found" ? 404
        : result.reason === "community_not_suspended" ||
          result.reason === "owner_membership_unavailable" ||
          result.reason === "state_changed" ? 409
        : result.reason === "rate_limited" ? 429
        : result.reason === "invalid_input" ? 400
        : result.reason === "database_update_failed" ? 500 : 502;
      return json({
        error: "Discord 社群恢復驗證未完成；社群及成員權限沒有被恢復。",
        reason: result.reason
      }, status);
    }
    return json({
      ok: true,
      communityId: result.communityId,
      status: result.status,
      actorMembership: result.actorMembership,
      otherMemberships: result.otherMemberships,
      modules: result.modules,
      verifiedRoleCount: result.verifiedRoleCount,
      syncedRoleCount: result.syncedRoleCount,
      rolesVerifiedAt: result.rolesVerifiedAt
    });
  }

  // Organization owners can suspend one Guild without affecting its
  // sibling communities. Memberships and enabled module entitlements are
  // invalidated in the same transaction; the signed Bot snapshot then carries
  // the suspended state to every Bot runtime.
  if (url.pathname === "/api/platform/organization/communities/suspend" &&
      request.method === "POST") {
    const selectedCommunityId = parseCookies(request.headers.get("Cookie") || "").ng_community;
    if (!selectedCommunityId) return json({ error: "尚未選擇社群。" }, 409);
    const resolved = await resolveTenantContext(env.DB, {
      actorId: session.actorId, sessionId: session.sessionId,
      communityId: selectedCommunityId
    });
    if (!resolved) return json({ error: "社群存取已失效，請重新選擇。" }, 403);
    if (!(await isOrganizationOwner(env.DB, resolved.context.organizationId, resolved.context.actorId))) {
      return json({ error: "只有組織擁有人可以暫停組織內的 Discord 社群。" }, 403);
    }

    let data;
    try {
      data = await request.json();
    } catch {
      return json({ error: "提交資料格式不正確。" }, 400);
    }
    const targetCommunityId = typeof data?.communityId === "string" ? data.communityId.trim() : "";
    if (!targetCommunityId || targetCommunityId.length > 128 ||
        Object.keys(data || {}).some(key => key !== "communityId")) {
      return json({ error: "請提供有效的目標社群 ID。" }, 400);
    }
    const target = await env.DB.prepare(
      "SELECT community_id, status FROM communities " +
      "WHERE community_id = ? AND organization_id = ? LIMIT 1"
    ).bind(targetCommunityId, resolved.context.organizationId).first();
    if (!target) return json({ error: "找不到此組織內的 Discord 社群。" }, 404);
    if (target.status !== "active") {
      return json({ error: "此社群目前並非啟用狀態，無需再次暫停。" }, 409);
    }
    const activeCommunities = await env.DB.prepare(
      "SELECT COUNT(*) AS count FROM communities WHERE organization_id = ? AND status = 'active'"
    ).bind(resolved.context.organizationId).first();
    if (Number(activeCommunities?.count || 0) <= 1) {
      return json({ error: "不能暫停組織最後一個啟用中的 Discord 社群；請先加入並核實另一個 Guild。" }, 409);
    }

    const timestamp = nowISO();
    try {
      await env.DB.batch([
        env.DB.prepare(
          "UPDATE communities SET status='suspended', updated_at=? " +
          "WHERE community_id=? AND organization_id=? AND status='active'"
        ).bind(timestamp, targetCommunityId, resolved.context.organizationId),
        env.DB.prepare(
          "UPDATE community_memberships SET status='suspended', " +
          "permission_version=permission_version+1, updated_at=? " +
          "WHERE community_id=? AND organization_id=? AND status='active'"
        ).bind(timestamp, targetCommunityId, resolved.context.organizationId),
        env.DB.prepare(
          "UPDATE module_entitlements SET status='suspended', updated_at=? " +
          "WHERE community_id=? AND status='enabled'"
        ).bind(timestamp, targetCommunityId),
        env.DB.prepare(
          "INSERT INTO platform_audit_events(" +
          "organization_id,community_id,actor_discord_id,action,target_type,target_id,details_json,created_at" +
          ") SELECT ?,?,?, 'community_suspended','community',?,?,? " +
          "WHERE EXISTS (SELECT 1 FROM communities WHERE community_id=? " +
          "AND organization_id=? AND status='suspended' AND updated_at=?)"
        ).bind(
          resolved.context.organizationId, targetCommunityId, resolved.context.actorId,
          targetCommunityId, JSON.stringify({ reason: "organization_owner_action" }), timestamp,
          targetCommunityId, resolved.context.organizationId, timestamp
        )
      ]);
    } catch {
      return json({ error: "社群未能暫停，資料沒有完成更新，請稍後重試。" }, 500);
    }

    const headers = targetCommunityId === selectedCommunityId
      ? { "set-cookie": cookie("ng_community", "", 0, secure) }
      : {};
    return json({
      ok: true,
      communityId: targetCommunityId,
      status: "suspended",
      memberships: "suspended",
      enabledModules: "suspended",
      requiresOwnerReverificationToRestore: true
    }, 200, headers);
  }

  if (url.pathname === "/api/platform/community/members" &&
      (request.method === "GET" || request.method === "POST")) {
    const communityId = parseCookies(request.headers.get("Cookie") || "").ng_community;
    if (!communityId) return json({ error: "尚未選擇社群。" }, 409);

    const resolved = await resolveTenantContext(env.DB, {
      actorId: session.actorId,
      sessionId: session.sessionId,
      communityId
    });
    if (!resolved) return json({ error: "社群存取已失效，請重新選擇。" }, 403);
    if (!(await isOrganizationOwner(env.DB, resolved.context.organizationId, resolved.context.actorId))) {
      return json({ error: "只有組織擁有人可以管理社群成員存取權。" }, 403);
    }

    if (request.method === "GET") {
      const search = url.searchParams;
      const limitText = search.get("limit") || "50";
      const limit = Number(limitText);
      const beforeId = search.get("beforeId");
      if (!/^\d{1,3}$/.test(limitText) || !Number.isInteger(limit) || limit < 1 || limit > 100 ||
          (beforeId !== null && !/^\d{17,20}$/.test(beforeId))) {
        return json({ error: "成員清單分頁參數不正確。" }, 400);
      }
      const rows = await env.DB.prepare(
        "SELECT cm.discord_user_id, cm.status, cm.roles_verified_at, cm.last_verified_at, " +
        "cm.created_at, cm.updated_at, om.membership_role, om.status AS organization_status " +
        "FROM community_memberships cm " +
        "JOIN organization_memberships om ON om.organization_id = cm.organization_id " +
        "AND om.discord_user_id = cm.discord_user_id " +
        "WHERE cm.organization_id = ? AND cm.community_id = ? " +
        (beforeId ? "AND cm.discord_user_id < ? " : "") +
        "ORDER BY cm.discord_user_id DESC LIMIT ?"
      ).bind(
        ...(beforeId
          ? [resolved.context.organizationId, resolved.context.communityId, beforeId, limit + 1]
          : [resolved.context.organizationId, resolved.context.communityId, limit + 1])
      ).all();
      const pageRows = (rows?.results || []).slice(0, limit);
      const hasMore = (rows?.results || []).length > limit;
      return json({
        tenant: {
          organizationId: resolved.context.organizationId,
          communityId: resolved.context.communityId
        },
        members: pageRows.map(row => ({
          discordUserId: row.discord_user_id,
          status: row.status,
          organizationRole: row.membership_role,
          organizationStatus: row.organization_status,
          rolesVerifiedAt: Number(row.roles_verified_at || 0),
          lastVerifiedAt: row.last_verified_at,
          createdAt: row.created_at,
          updatedAt: row.updated_at
        })),
        nextCursor: hasMore && pageRows.length ? pageRows[pageRows.length - 1].discord_user_id : null
      });
    }

    let data;
    try {
      data = await request.json();
    } catch {
      return json({ error: "提交資料格式不正確。" }, 400);
    }
    const targetId = typeof data?.discordUserId === "string" ? data.discordUserId.trim() : "";
    if (!/^\d{17,20}$/.test(targetId)) {
      return json({ error: "請輸入有效的 Discord 使用者 ID。" }, 400);
    }
    if (typeof env.DISCORD_BOT_TOKEN !== "string" || env.DISCORD_BOT_TOKEN.length < 20) {
      return json({ error: "Discord Bot 尚未完成設定，暫時無法核實社群成員。" }, 503);
    }

    const community = await env.DB.prepare(
      "SELECT discord_guild_id FROM communities " +
      "WHERE community_id = ? AND organization_id = ? AND status = 'active' LIMIT 1"
    ).bind(resolved.context.communityId, resolved.context.organizationId).first();
    if (!community?.discord_guild_id || !/^\d{17,20}$/.test(community.discord_guild_id)) {
      return json({ error: "找不到有效的 Discord 社群。" }, 404);
    }

    let discordResponse;
    try {
      discordResponse = await fetch(
        "https://discord.com/api/v10/guilds/" + community.discord_guild_id + "/members/" + targetId,
        {
          method: "GET",
          headers: { Authorization: "Bot " + env.DISCORD_BOT_TOKEN },
          redirect: "error",
          signal: AbortSignal.timeout(7000)
        }
      );
    } catch {
      return json({ error: "暫時無法向 Discord 核實成員身分，請稍後重試。" }, 502);
    }
    if (discordResponse.status === 404) {
      return json({ error: "此 Discord 使用者目前不在所選社群內，未授予任何存取權。" }, 404);
    }
    if (discordResponse.status === 429) {
      return json({ error: "Discord 暫時限制成員核實請求，請稍後重試。" }, 429);
    }
    if (!discordResponse.ok) {
      return json({ error: "Discord 成員核實未能完成，未授予任何存取權。" }, 502);
    }

    let member;
    try {
      member = await discordResponse.json();
    } catch {
      return json({ error: "Discord 回傳的成員資料格式不正確。" }, 502);
    }
    const roleIds = member?.roles;
    if (!member?.user || member.user.id !== targetId || !Array.isArray(roleIds) ||
        roleIds.length > 250 ||
        !roleIds.every(roleId => typeof roleId === "string" && /^\d{17,20}$/.test(roleId)) ||
        new Set(roleIds).size !== roleIds.length) {
      return json({ error: "Discord 回傳的成員資料未能通過完整性核實。" }, 502);
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    const timestamp = nowISO();
    try {
      const writes = await Promise.all(await env.DB.batch([
        // Create an organization membership only when none exists. Never
        // reactivate a suspended/removed organization membership as a side
        // effect of granting access to a single community.
        env.DB.prepare(
          "INSERT INTO organization_memberships(" +
          "organization_id,discord_user_id,membership_role,status,created_at,updated_at" +
          ") VALUES(?,?,'member','active',?,?) ON CONFLICT(organization_id,discord_user_id) DO NOTHING"
        ).bind(
          resolved.context.organizationId, targetId, timestamp, timestamp
        ),
        env.DB.prepare(
          "INSERT INTO community_memberships(" +
          "community_id,organization_id,discord_user_id,status,permission_version,discord_role_ids_json," +
          "roles_checked_at,roles_verified_at,joined_at,last_verified_at,created_at,updated_at" +
          ") SELECT ?,?,?, 'active',1,?,?,?,NULL,?,?,? " +
          "WHERE EXISTS (SELECT 1 FROM organization_memberships " +
          "WHERE organization_id = ? AND discord_user_id = ? AND status = 'active') " +
          "ON CONFLICT(community_id,discord_user_id) DO UPDATE SET " +
          "status='active', permission_version=community_memberships.permission_version+1, " +
          "discord_role_ids_json=excluded.discord_role_ids_json, " +
          "roles_checked_at=excluded.roles_checked_at, roles_verified_at=excluded.roles_verified_at, " +
          "last_verified_at=excluded.last_verified_at, updated_at=excluded.updated_at"
        ).bind(
          resolved.context.communityId, resolved.context.organizationId, targetId,
          JSON.stringify(roleIds), nowSeconds, nowSeconds, timestamp, timestamp, timestamp,
          resolved.context.organizationId, targetId
        ),
        env.DB.prepare(
          "INSERT INTO platform_audit_events(" +
          "organization_id,community_id,actor_discord_id,action,target_type,target_id,details_json,created_at" +
          ") SELECT ?,?,?, 'community_member_access_granted','discord_user',?,?,? " +
          "WHERE EXISTS (SELECT 1 FROM organization_memberships " +
          "WHERE organization_id = ? AND discord_user_id = ? AND status = 'active')"
        ).bind(
          resolved.context.organizationId, resolved.context.communityId,
          resolved.context.actorId, targetId,
          JSON.stringify({ verifiedBy: "discord_api", roleCount: roleIds.length }), timestamp,
          resolved.context.organizationId, targetId
        )
      ]));
      const membershipChanges = Number(
        writes?.[1]?.meta?.changes ?? writes?.[1]?.changes ?? 0
      );
      if (membershipChanges === 0) {
        return json({
          error: "此帳戶的組織存取權目前已暫停或移除；請先由組織管理流程恢復，沒有授予任何社群存取權。"
        }, 409);
      }
    } catch {
      return json({ error: "成員存取權未能保存；沒有完成授權，請稍後重試。" }, 500);
    }

    return json({
      ok: true,
      member: {
        discordUserId: targetId,
        status: "active",
        rolesVerifiedAt: nowSeconds,
        roleCount: roleIds.length
      }
    });
  }

  const memberSuspendMatch = url.pathname.match(new RegExp("^/api/platform/community/members/([0-9]{17,20})/suspend$"));
  if (memberSuspendMatch && request.method === "POST") {
    const communityId = parseCookies(request.headers.get("Cookie") || "").ng_community;
    if (!communityId) return json({ error: "尚未選擇社群。" }, 409);

    const resolved = await resolveTenantContext(env.DB, {
      actorId: session.actorId,
      sessionId: session.sessionId,
      communityId
    });
    if (!resolved) return json({ error: "社群存取已失效，請重新選擇。" }, 403);
    if (!(await isOrganizationOwner(env.DB, resolved.context.organizationId, resolved.context.actorId))) {
      return json({ error: "只有組織擁有人可以管理社群成員存取權。" }, 403);
    }

    const targetId = memberSuspendMatch[1];
    const target = await env.DB.prepare(
      "SELECT cm.discord_user_id, om.membership_role FROM community_memberships cm " +
      "JOIN organization_memberships om ON om.organization_id = cm.organization_id " +
      "AND om.discord_user_id = cm.discord_user_id " +
      "WHERE cm.organization_id = ? AND cm.community_id = ? AND cm.discord_user_id = ? LIMIT 1"
    ).bind(
      resolved.context.organizationId, resolved.context.communityId, targetId
    ).first();
    if (!target) return json({ error: "找不到此社群成員。" }, 404);
    if (target.membership_role === "owner") {
      return json({ error: "不能透過社群成員管理暫停組織擁有人的存取權。" }, 409);
    }

    const timestamp = nowISO();
    try {
      await env.DB.batch([
        env.DB.prepare(
          "UPDATE community_memberships SET status='suspended', " +
          "permission_version=permission_version+1, updated_at=? " +
          "WHERE organization_id=? AND community_id=? AND discord_user_id=?"
        ).bind(
          timestamp, resolved.context.organizationId,
          resolved.context.communityId, targetId
        ),
        env.DB.prepare(
          "INSERT INTO platform_audit_events(" +
          "organization_id,community_id,actor_discord_id,action,target_type,target_id,details_json,created_at" +
          ") VALUES(?,?,?,'community_member_access_suspended','discord_user',?,'{}',?)"
        ).bind(
          resolved.context.organizationId, resolved.context.communityId,
          resolved.context.actorId, targetId, timestamp
        )
      ]);
    } catch {
      return json({ error: "成員存取權未能暫停，請稍後重試。" }, 500);
    }
    return json({ ok: true, discordUserId: targetId, status: "suspended" });
  }

  if (url.pathname === "/api/platform/community/roles" && request.method === "GET") {
    const communityId = parseCookies(request.headers.get("Cookie") || "").ng_community;
    if (!communityId) return json({ error: "尚未選擇社群。" }, 409);

    const resolved = await resolveTenantContext(env.DB, {
      actorId: session.actorId,
      sessionId: session.sessionId,
      communityId
    });
    if (!resolved) {
      return json({ error: "社群存取已失效，請重新選擇。" }, 403, {
        "set-cookie": cookie("ng_community", "", 0, secure)
      });
    }
    if (!resolved.permissions.includes("permissions.view") &&
        !(await isOrganizationOwner(env.DB, resolved.context.organizationId, resolved.context.actorId))) {
      return json({ error: "沒有查看社群權限設定的權限。" }, 403);
    }

    const result = await env.DB.prepare(`
      SELECT
        cr.discord_role_id,
        cr.display_name,
        cr.rank,
        cr.status,
        COALESCE((
          SELECT json_group_array(permission)
          FROM (
            SELECT crp.permission AS permission
            FROM community_role_permissions crp
            WHERE crp.community_id = cr.community_id
              AND crp.discord_role_id = cr.discord_role_id
              AND crp.granted = 1
            ORDER BY crp.permission
          )
        ), '[]') AS permissions_json
      FROM community_roles cr
      WHERE cr.community_id = ?
      ORDER BY cr.rank DESC, cr.display_name COLLATE NOCASE, cr.discord_role_id
      LIMIT 200
    `).bind(resolved.context.communityId).all();

    const roles = [];
    for (const row of result?.results || []) {
      let permissions = [];
      try {
        const parsed = JSON.parse(row.permissions_json || "[]");
        if (Array.isArray(parsed)) {
          permissions = [...new Set(parsed.filter(value =>
            typeof value === "string" && value.length > 0 && value.length <= 120
          ))];
        }
      } catch {
        permissions = [];
      }
      roles.push({
        roleId: row.discord_role_id,
        name: row.display_name,
        rank: Number(row.rank || 0),
        status: row.status,
        permissions
      });
    }

    return json({
      tenant: {
        organizationId: resolved.context.organizationId,
        communityId: resolved.context.communityId
      },
      roles
    });
  }

  if (url.pathname === "/api/platform/community/roles/sync" && request.method === "POST") {
    const communityId = parseCookies(request.headers.get("Cookie") || "").ng_community;
    if (!communityId) return json({ error: "尚未選擇社群。" }, 409);

    const resolved = await resolveTenantContext(env.DB, {
      actorId: session.actorId, sessionId: session.sessionId, communityId
    });
    if (!resolved) return json({ error: "社群存取已失效，請重新選擇。" }, 403);
    if (!(await isOrganizationOwner(env.DB, resolved.context.organizationId, resolved.context.actorId))) {
      return json({ error: "只有組織擁有人可以同步及管理社群身分組。" }, 403);
    }
    if (typeof env.DISCORD_BOT_TOKEN !== "string" || env.DISCORD_BOT_TOKEN.length < 20) {
      return json({ error: "Discord Bot 尚未完成設定。" }, 503);
    }

    const { syncCommunityRoles } = await import("./community-role-sync.js");
    const result = await syncCommunityRoles({
      db: env.DB, communityId: resolved.context.communityId,
      organizationId: resolved.context.organizationId,
      actorId: resolved.context.actorId, botToken: env.DISCORD_BOT_TOKEN
    });
    if (!result.ok) {
      const status = result.reason === "discord_rate_limited" ? 429
        : result.reason === "community_unavailable" ? 404
        : result.reason === "discord_access_denied" ? 502
        : result.reason === "invalid_input" ? 400 : 502;
      return json({ error: "Discord 身分組同步未完成；現有權限設定不會被部分覆寫。", reason: result.reason }, status);
    }

    return json({ ok: true, syncedRoles: result.syncedRoles, disabledRoles: result.disabledRoles });
  }

  const rolePermissionMatch = url.pathname.match(/^\/api\/platform\/community\/roles\/(\d{17,20})\/permissions$/);
  if (rolePermissionMatch && request.method === "PUT") {
    const communityId = parseCookies(request.headers.get("Cookie") || "").ng_community;
    if (!communityId) return json({ error: "尚未選擇社群。" }, 409);

    const resolved = await resolveTenantContext(env.DB, {
      actorId: session.actorId, sessionId: session.sessionId, communityId
    });
    if (!resolved) return json({ error: "社群存取已失效，請重新選擇。" }, 403);
    if (!(await isOrganizationOwner(env.DB, resolved.context.organizationId, resolved.context.actorId))) {
      return json({ error: "只有組織擁有人可以設定社群身分組權限。" }, 403);
    }

    const roleId = rolePermissionMatch[1];
    const role = await env.DB.prepare(
      "SELECT discord_role_id FROM community_roles " +
      "WHERE community_id = ? AND discord_role_id = ? AND status = 'active' LIMIT 1"
    ).bind(resolved.context.communityId, roleId).first();
    if (!role) return json({ error: "找不到此社群內有效的 Discord 身分組。" }, 404);

    let data;
    try {
      data = await request.json();
    } catch {
      return json({ error: "提交資料格式不正確。" }, 400);
    }
    const catalog = [
      "modules.view", "modules.manage", "permissions.view",
      "staff.view", "staff.sync", "support.tickets.manage"
    ];
    if (!data || typeof data !== "object" || Array.isArray(data) ||
        !data.grants || typeof data.grants !== "object" || Array.isArray(data.grants) ||
        Object.keys(data.grants).length !== catalog.length ||
        Object.keys(data.grants).some(key => !catalog.includes(key)) ||
        catalog.some(key => typeof data.grants[key] !== "boolean")) {
      return json({ error: "權限清單不完整或包含不支援的項目，請重新載入後再試。" }, 400);
    }

    const timestamp = nowISO();
    const statements = catalog.map(permission => env.DB.prepare(
      "INSERT INTO community_role_permissions(" +
      "community_id, discord_role_id, permission, granted, updated_by_discord_id, updated_at" +
      ") VALUES(?,?,?,?,?,?) " +
      "ON CONFLICT(community_id, discord_role_id, permission) DO UPDATE SET " +
      "granted=excluded.granted, updated_by_discord_id=excluded.updated_by_discord_id, updated_at=excluded.updated_at"
    ).bind(
      resolved.context.communityId, roleId, permission,
      data.grants[permission] ? 1 : 0, resolved.context.actorId, timestamp
    ));
    statements.push(env.DB.prepare(
      "INSERT INTO platform_audit_events(" +
      "organization_id, community_id, actor_discord_id, action, target_type, target_id, details_json, created_at" +
      ") VALUES(?,?,?,?,?,?,?,?)"
    ).bind(
      resolved.context.organizationId, resolved.context.communityId,
      resolved.context.actorId, "community_role_permissions_updated", "discord_role", roleId,
      JSON.stringify({ permissions: catalog.filter(permission => data.grants[permission]) }),
      timestamp
    ));
    try {
      await env.DB.batch(statements);
    } catch {
      return json({ error: "身分組權限未能保存，請稍後重試。" }, 500);
    }
    return json({ ok: true, roleId, permissions: catalog.filter(permission => data.grants[permission]) });
  }

  const staffDetailMatch = url.pathname.match(/^\/api\/platform\/community\/staff\/(\d{17,20})$/);
  if (staffDetailMatch && request.method === "GET") {
    const communityId = parseCookies(request.headers.get("Cookie") || "").ng_community;
    if (!communityId) return json({ error: "尚未選擇社群。" }, 409);

    const resolved = await resolveTenantContext(env.DB, {
      actorId: session.actorId,
      sessionId: session.sessionId,
      communityId
    });
    if (!resolved) {
      return json({ error: "社群存取已失效，請重新選擇。" }, 403, {
        "set-cookie": cookie("ng_community", "", 0, secure)
      });
    }
    if (!resolved.permissions.includes("staff.view")) {
      return json({ error: "沒有查看工作人員資料的權限。" }, 403);
    }

    const targetId = staffDetailMatch[1];
    const row = await env.DB.prepare(`
      SELECT
        discord_id, username, global_name, avatar, nickname,
        role_ids_json, role_title, rank, first_seen_at, last_seen_at
      FROM community_staff
      WHERE community_id = ? AND discord_id = ? AND status = 'active'
      LIMIT 1
    `).bind(resolved.context.communityId, targetId).first();
    if (!row) return json({ error: "找不到該社群的工作人員。" }, 404);

    const historyResult = await env.DB.prepare(`
      SELECT action, old_value, new_value, actor_discord_id, created_at
      FROM community_staff_history
      WHERE community_id = ? AND staff_discord_id = ?
      ORDER BY created_at DESC, id DESC
      LIMIT 50
    `).bind(resolved.context.communityId, targetId).all();

    let roleIds = [];
    try {
      const parsed = JSON.parse(row.role_ids_json || "[]");
      if (Array.isArray(parsed)) {
        roleIds = parsed.filter(id => typeof id === "string" && /^\d{17,20}$/.test(id));
      }
    } catch {
      roleIds = [];
    }

    return json({
      tenant: {
        organizationId: resolved.context.organizationId,
        communityId: resolved.context.communityId
      },
      staff: {
        discordId: row.discord_id,
        username: row.username,
        globalName: row.global_name,
        avatar: row.avatar,
        nickname: row.nickname,
        roleIds,
        roleTitle: row.role_title,
        rank: Number(row.rank || 0),
        firstSeenAt: row.first_seen_at,
        lastSeenAt: row.last_seen_at
      },
      history: (historyResult?.results || []).map(item => ({
        action: item.action,
        oldValue: item.old_value,
        newValue: item.new_value,
        actorId: item.actor_discord_id,
        createdAt: item.created_at
      }))
    });
  }

  if (url.pathname === "/api/platform/community/staff" && request.method === "GET") {
    const communityId = parseCookies(request.headers.get("Cookie") || "").ng_community;
    if (!communityId) return json({ error: "尚未選擇社群。" }, 409);

    const resolved = await resolveTenantContext(env.DB, {
      actorId: session.actorId,
      sessionId: session.sessionId,
      communityId
    });
    if (!resolved) {
      return json({ error: "社群存取已失效，請重新選擇。" }, 403, {
        "set-cookie": cookie("ng_community", "", 0, secure)
      });
    }
    if (!resolved.permissions.includes("staff.view")) {
      return json({ error: "沒有查看工作人員名冊的權限。" }, 403);
    }

    const result = await env.DB.prepare(`
      SELECT
        discord_id, username, global_name, avatar, nickname,
        role_ids_json, role_title, rank, first_seen_at, last_seen_at
      FROM community_staff
      WHERE community_id = ? AND status = 'active'
      ORDER BY rank DESC, username COLLATE NOCASE, discord_id
      LIMIT 500
    `).bind(resolved.context.communityId).all();

    const staff = (result?.results || []).map(row => {
      let roleIds = [];
      try {
        const parsed = JSON.parse(row.role_ids_json || "[]");
        if (Array.isArray(parsed)) {
          roleIds = parsed.filter(id => typeof id === "string" && /^\d{17,20}$/.test(id));
        }
      } catch {
        roleIds = [];
      }
      return {
        discordId: row.discord_id,
        username: row.username,
        globalName: row.global_name,
        avatar: row.avatar,
        nickname: row.nickname,
        roleIds,
        roleTitle: row.role_title,
        rank: Number(row.rank || 0),
        firstSeenAt: row.first_seen_at,
        lastSeenAt: row.last_seen_at
      };
    });

    return json({
      tenant: {
        organizationId: resolved.context.organizationId,
        communityId: resolved.context.communityId
      },
      staff
    });
  }

  if (url.pathname === "/api/platform/community/staff/sync" && request.method === "POST") {
    const communityId = parseCookies(request.headers.get("Cookie") || "").ng_community;
    if (!communityId) return json({ error: "尚未選擇社群。" }, 409);

    const resolved = await resolveTenantContext(env.DB, {
      actorId: session.actorId,
      sessionId: session.sessionId,
      communityId
    });
    if (!resolved) {
      return json({ error: "社群存取已失效，請重新選擇。" }, 403, {
        "set-cookie": cookie("ng_community", "", 0, secure)
      });
    }
    if (!resolved.permissions.includes("staff.sync")) {
      return json({ error: "沒有同步社群工作人員名冊的權限。" }, 403);
    }
    if (typeof env.DISCORD_BOT_TOKEN !== "string" || env.DISCORD_BOT_TOKEN.length < 20) {
      return json({ error: "Discord Bot 尚未完成設定。" }, 503);
    }

    const result = await syncCommunityStaff({
      db: env.DB,
      communityId: resolved.context.communityId,
      organizationId: resolved.context.organizationId,
      actorId: resolved.context.actorId,
      botToken: env.DISCORD_BOT_TOKEN
    });
    if (result.ok) return json(result);
    const status = result.reason === "sync_already_running" ? 409
      : result.reason === "discord_rate_limited" ? 429
      : result.reason === "community_unavailable" ? 404
      : result.reason?.startsWith("discord_") ? 502
      : 500;
    return json({ error: "社群名冊同步未完成；現有名冊不會因不完整資料而被覆寫。", reason: result.reason }, status);
  }

  if (url.pathname === "/api/platform/tenant/clear" && request.method === "POST") {
    return json({ ok: true }, 200, {
      "set-cookie": cookie("ng_community", "", 0, secure)
    });
  }

  if (url.pathname === "/api/platform/community/modules" && request.method === "GET") {
    const communityId = parseCookies(request.headers.get("Cookie") || "").ng_community;
    if (!communityId) return json({ error: "尚未選擇社群。" }, 409);

    const resolved = await resolveTenantContext(env.DB, {
      actorId: session.actorId,
      sessionId: session.sessionId,
      communityId
    });
    if (!resolved) {
      return json({ error: "社群存取已失效，請重新選擇。" }, 403, {
        "set-cookie": cookie("ng_community", "", 0, secure)
      });
    }
    if (!resolved.permissions.includes("modules.view") &&
        !resolved.permissions.includes("modules.manage") &&
        !(await isOrganizationOwner(env.DB, resolved.context.organizationId, resolved.context.actorId))) {
      return json({ error: "沒有查看社群模組設定的權限。" }, 403);
    }

    const result = await env.DB.prepare(
      "SELECT module_key, status, configuration_json, starts_at, expires_at, updated_at " +
      "FROM module_entitlements WHERE community_id = ? AND module_key = 'support' LIMIT 1"
    ).bind(resolved.context.communityId).first();

    let configuration = {};
    try {
      const parsed = JSON.parse(result?.configuration_json || "{}");
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        configuration = {
          categoryId: typeof parsed.categoryId === "string" &&
            /^\d{17,20}$/.test(parsed.categoryId) ? parsed.categoryId : null
        };
      }
    } catch {
      configuration = {};
    }

    const status = result?.status || "disabled";
    const startsAt = result?.starts_at || null;
    const expiresAt = result?.expires_at || null;
    let effectiveStatus = status;
    if (status === "enabled") {
      const starts = startsAt ? Date.parse(startsAt) : null;
      const expires = expiresAt ? Date.parse(expiresAt) : null;
      if ((startsAt && !Number.isFinite(starts)) || (expiresAt && !Number.isFinite(expires))) {
        effectiveStatus = "invalid";
      } else if (expires !== null && expires <= Date.now()) {
        effectiveStatus = "expired";
      } else if (starts !== null && starts > Date.now()) {
        effectiveStatus = "scheduled";
      }
    }

    return json({
      tenant: {
        organizationId: resolved.context.organizationId,
        communityId: resolved.context.communityId
      },
      modules: [{
        key: "support",
        status,
        effectiveStatus,
        configuration,
        startsAt,
        expiresAt,
        updatedAt: result?.updated_at || null
      }]
    });
  }

  if (url.pathname === "/api/platform/community/modules/support" && request.method === "PUT") {
    const communityId = parseCookies(request.headers.get("Cookie") || "").ng_community;
    if (!communityId) return json({ error: "尚未選擇社群。" }, 409);

    const resolved = await resolveTenantContext(env.DB, {
      actorId: session.actorId,
      sessionId: session.sessionId,
      communityId
    });
    if (!resolved) {
      return json({ error: "社群存取已失效，請重新選擇。" }, 403, {
        "set-cookie": cookie("ng_community", "", 0, secure)
      });
    }
    if (!resolved.permissions.includes("modules.manage") &&
        !(await isOrganizationOwner(env.DB, resolved.context.organizationId, resolved.context.actorId))) {
      return json({ error: "沒有管理社群模組的權限。" }, 403);
    }

    let data;
    try {
      data = await request.json();
    } catch {
      return json({ error: "提交資料格式不正確。" }, 400);
    }
    const status = data?.status;
    const categoryId = data?.configuration?.categoryId;
    if (!["enabled", "disabled", "suspended"].includes(status) ||
        typeof categoryId !== "string" || !/^\d{17,20}$/.test(categoryId)) {
      return json({ error: "支援模組狀態或案件分類頻道 ID 不正確。" }, 400);
    }

    if (typeof env.DISCORD_BOT_TOKEN !== "string" || env.DISCORD_BOT_TOKEN.length < 20) {
      return json({ error: "Discord Bot 尚未完成設定，暫時無法核實案件分類頻道。" }, 503);
    }
    const community = await env.DB.prepare(
      "SELECT discord_guild_id FROM communities " +
      "WHERE community_id = ? AND organization_id = ? AND status = 'active' LIMIT 1"
    ).bind(resolved.context.communityId, resolved.context.organizationId).first();
    if (!community) return json({ error: "找不到有效的 Discord 社群。" }, 404);

    const { validateDiscordCategoryChannel } = await import("./discord-channel-validation.js");
    const channelCheck = await validateDiscordCategoryChannel({
      guildId: community.discord_guild_id,
      channelId: categoryId,
      botToken: env.DISCORD_BOT_TOKEN
    });
    if (!channelCheck.ok) {
      const statusCode = channelCheck.reason === "channel_not_category" ? 400
        : channelCheck.reason === "discord_rate_limited" ? 429
        : channelCheck.reason === "invalid_input" ? 400 : 502;
      return json({
        error: channelCheck.reason === "channel_not_category"
          ? "所選頻道不存在、並非此社群的分類頻道，或已被刪除。"
          : "暫時無法向 Discord 核實案件分類頻道，請稍後重試。",
        reason: channelCheck.reason
      }, statusCode);
    }

    const normalizeDate = value => {
      if (value === null || value === undefined || value === "") return null;
      if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return undefined;
      return new Date(value).toISOString();
    };
    const startsAt = normalizeDate(data.startsAt);
    const expiresAt = normalizeDate(data.expiresAt);
    if (startsAt === undefined || expiresAt === undefined ||
        (startsAt && expiresAt && Date.parse(expiresAt) <= Date.parse(startsAt)) ||
        (status === "enabled" && expiresAt && Date.parse(expiresAt) <= Date.now())) {
      return json({ error: "模組啟用期限不正確。" }, 400);
    }

    const now = nowISO();
    try {
      await env.DB.batch([
        env.DB.prepare(
          "INSERT INTO module_entitlements(" +
          "community_id, module_key, status, configuration_json, starts_at, expires_at, updated_by_discord_id, updated_at" +
          ") VALUES(?, 'support', ?, ?, ?, ?, ?, ?) " +
          "ON CONFLICT(community_id, module_key) DO UPDATE SET " +
          "status=excluded.status, configuration_json=excluded.configuration_json, " +
          "starts_at=excluded.starts_at, expires_at=excluded.expires_at, " +
          "updated_by_discord_id=excluded.updated_by_discord_id, updated_at=excluded.updated_at"
        ).bind(
          resolved.context.communityId, status, JSON.stringify({ categoryId }),
          startsAt, expiresAt, resolved.context.actorId, now
        ),
        env.DB.prepare(
          "INSERT INTO platform_audit_events(" +
          "organization_id, community_id, actor_discord_id, action, target_type, target_id, details_json, created_at" +
          ") VALUES(?,?,?,?,?,?,?,?)"
        ).bind(
          resolved.context.organizationId, resolved.context.communityId,
          resolved.context.actorId, "community_module_entitlement_updated", "module",
          "support", JSON.stringify({ status, categoryId, startsAt, expiresAt }), now
        )
      ]);
    } catch {
      return json({ error: "支援模組設定未能保存，請稍後重試。" }, 500);
    }

    return json({
      ok: true,
      module: {
        key: "support",
        status,
        configuration: { categoryId },
        startsAt,
        expiresAt,
        updatedAt: now
      }
    });
  }

  if (url.pathname === "/api/platform/community/audit" && request.method === "GET") {
    const communityId = parseCookies(request.headers.get("Cookie") || "").ng_community;
    if (!communityId) return json({ error: "尚未選擇社群。" }, 409);
    const resolved = await resolveTenantContext(env.DB, {
      actorId: session.actorId, sessionId: session.sessionId, communityId
    });
    if (!resolved) return json({ error: "社群存取已失效，請重新選擇。" }, 403);
    if (!(await isOrganizationOwner(env.DB, resolved.context.organizationId, resolved.context.actorId))) {
      return json({ error: "只有組織擁有人可以查看社群設定審計紀錄。" }, 403);
    }

    const search = new URL(request.url).searchParams;
    const requestedLimit = Number(search.get("limit") || 50);
    const limit = Number.isSafeInteger(requestedLimit)
      ? Math.min(100, Math.max(1, requestedLimit)) : 50;
    const rawBeforeId = search.get("beforeId");
    const beforeId = rawBeforeId === null ? null : Number(rawBeforeId);
    if (rawBeforeId !== null && (!Number.isSafeInteger(beforeId) || beforeId < 1)) {
      return json({ error: "審計紀錄分頁游標不正確。" }, 400);
    }
    const rows = await env.DB.prepare(
      "SELECT id, actor_discord_id, action, target_type, target_id, details_json, created_at " +
      "FROM platform_audit_events WHERE organization_id = ? AND (community_id = ? OR community_id IS NULL) " +
      (beforeId === null ? "" : "AND id < ? ") +
      "ORDER BY id DESC LIMIT ?"
    ).bind(...(beforeId === null
      ? [resolved.context.organizationId, resolved.context.communityId, limit + 1]
      : [resolved.context.organizationId, resolved.context.communityId, beforeId, limit + 1])).all();

    const fetchedRows = rows?.results || [];
    const hasMore = fetchedRows.length > limit;
    const pageRows = fetchedRows.slice(0, limit);
    const events = pageRows.map(row => {
      let details = {};
      try {
        const parsed = JSON.parse(row.details_json || "{}");
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) details = parsed;
      } catch {}
      return {
        id: Number(row.id),
        actorId: row.actor_discord_id,
        action: row.action,
        targetType: row.target_type,
        targetId: row.target_id,
        details,
        createdAt: row.created_at
      };
    });
    return json({
      tenant: { organizationId: resolved.context.organizationId, communityId: resolved.context.communityId },
      events,
      nextCursor: hasMore && pageRows.length ? String(pageRows[pageRows.length - 1].id) : null
    });
  }

  return json({ error: "找不到平台租戶路由。" }, 404);
}
