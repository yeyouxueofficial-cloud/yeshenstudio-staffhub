import {
  acquireCommunityStaffSyncLease,
  renewCommunityStaffSyncLease,
  releaseCommunityStaffSyncLease
} from "./community-sync-lock.js";

const DISCORD_ID = /^\d{17,20}$/;
const PAGE_SIZE = 1000;
const MAX_MEMBERS = 10000;
const MAX_PAGES = 11;
const REQUEST_TIMEOUT_MS = 8000;
const STAGE_BATCH_SIZE = 100;
const DISCORD_API = "https://discord.com/api/v10";

function validMember(member) {
  return member && typeof member === "object" &&
    member.user && typeof member.user === "object" &&
    typeof member.user.id === "string" && DISCORD_ID.test(member.user.id) &&
    typeof member.user.username === "string" &&
    Array.isArray(member.roles) &&
    member.roles.every(roleId => typeof roleId === "string" && DISCORD_ID.test(roleId));
}

/**
 * Fetch a complete guild member snapshot. A partial page, malformed response,
 * rate limit, timeout or configured safety cap is a hard failure.
 */
export async function collectDiscordGuildMembers({
  guildId,
  botToken,
  fetchImpl = fetch,
  maxMembers = MAX_MEMBERS,
  maxPages = MAX_PAGES
}) {
  if (typeof guildId !== "string" || !DISCORD_ID.test(guildId) ||
      typeof botToken !== "string" || botToken.length < 20 || botToken.length > 4096 ||
      typeof fetchImpl !== "function" ||
      !Number.isSafeInteger(maxMembers) || maxMembers < 1 ||
      !Number.isSafeInteger(maxPages) || maxPages < 1) {
    return Object.freeze({ ok: false, reason: "invalid_input" });
  }

  const members = [];
  let after = "0";
  for (let page = 0; page < maxPages; page += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let response;
    try {
      response = await fetchImpl(
        `${DISCORD_API}/guilds/${guildId}/members?limit=${PAGE_SIZE}&after=${after}`,
        {
          method: "GET",
          headers: { Authorization: `Bot ${botToken}` },
          signal: controller.signal
        }
      );
    } catch {
      clearTimeout(timeout);
      return Object.freeze({ ok: false, reason: "discord_network_error" });
    }
    clearTimeout(timeout);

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

    let batch;
    try {
      batch = await response.json();
    } catch {
      return Object.freeze({ ok: false, reason: "invalid_discord_response" });
    }
    if (!Array.isArray(batch) || !batch.every(validMember)) {
      return Object.freeze({ ok: false, reason: "invalid_discord_response" });
    }
    if (batch.length === 0) {
      return Object.freeze({ ok: true, members: Object.freeze(members), pages: page });
    }

    let previous = after === "0" ? 0n : BigInt(after);
    for (const member of batch) {
      const current = BigInt(member.user.id);
      if (current <= previous) {
        return Object.freeze({ ok: false, reason: "discord_pagination_not_monotonic" });
      }
      previous = current;
      members.push(member);
      if (members.length > maxMembers) {
        return Object.freeze({ ok: false, reason: "member_limit_exceeded" });
      }
    }
    after = batch[batch.length - 1].user.id;
    if (batch.length < PAGE_SIZE) {
      return Object.freeze({ ok: true, members: Object.freeze(members), pages: page + 1 });
    }
  }

  return Object.freeze({ ok: false, reason: "page_limit_exceeded" });
}

function avatarUrl(user) {
  if (!user || typeof user.id !== "string" || typeof user.avatar !== "string") return null;
  const extension = user.avatar.startsWith("a_") ? "gif" : "png";
  return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${extension}?size=128`;
}

export function buildCommunityStaffStageRows({
  discordMembers,
  eligibleMemberIds,
  configuredRoles,
  leaseToken,
  nowSeconds
}) {
  const eligible = eligibleMemberIds instanceof Set ? eligibleMemberIds : new Set(eligibleMemberIds);
  const roles = new Map(configuredRoles.map(role => [role.roleId, role]));
  const rows = [];
  for (const member of discordMembers) {
    const user = member.user;
    if (!eligible.has(user.id)) continue;
    const roleIds = [...new Set(member.roles)];
    const matched = roleIds
      .map(id => roles.get(id))
      .filter(role => role && role.status === "active")
      .sort((a, b) => Number(b.rank) - Number(a.rank) || a.roleId.localeCompare(b.roleId));
    const primary = matched[0] || null;
    rows.push({
      leaseToken,
      discordId: user.id,
      username: user.username.slice(0, 100) || "Discord User",
      globalName: typeof user.global_name === "string" ? user.global_name.slice(0, 100) : null,
      avatar: avatarUrl(user),
      nickname: typeof member.nick === "string" ? member.nick.slice(0, 100) : null,
      roleIdsJson: JSON.stringify(roleIds),
      roleTitle: primary ? String(primary.displayName).slice(0, 100) : "成員",
      rank: primary && Number.isSafeInteger(Number(primary.rank)) ? Number(primary.rank) : 0,
      isStaff: matched.length > 0 ? 1 : 0,
      capturedAt: nowSeconds
    });
  }
  return rows;
}

async function stageRows(db, communityId, rows) {
  for (let offset = 0; offset < rows.length; offset += STAGE_BATCH_SIZE) {
    const chunk = rows.slice(offset, offset + STAGE_BATCH_SIZE);
    const statements = chunk.map(row => db.prepare(`
      INSERT INTO community_staff_sync_stage(
        community_id, lease_token, discord_id, username, global_name, avatar,
        nickname, role_ids_json, role_title, rank, is_staff, captured_at
      ) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      communityId, row.leaseToken, row.discordId, row.username, row.globalName,
      row.avatar, row.nickname, row.roleIdsJson, row.roleTitle, row.rank,
      row.isStaff, row.capturedAt
    ));
    await db.batch(statements);
  }
}

async function finalizeSnapshot(db, {
  communityId,
  organizationId,
  leaseToken,
  actorId,
  nowSeconds,
  nowISO
}) {
  // D1 batch is transactional: a failure cannot leave half of the live roster updated.
  await db.batch([
    db.prepare(`
      INSERT INTO community_staff_history(
        community_id, staff_discord_id, action, old_value, new_value,
        actor_discord_id, created_at
      )
      SELECT cs.community_id, cs.discord_id, 'roles_changed',
        cs.role_ids_json, st.role_ids_json, ?, ?
      FROM community_staff cs
      JOIN community_staff_sync_stage st
        ON st.community_id = cs.community_id
       AND st.discord_id = cs.discord_id
       AND st.lease_token = ?
       AND st.is_staff = 1
      WHERE cs.community_id = ?
        AND cs.role_ids_json <> st.role_ids_json
    `).bind(actorId, nowISO, leaseToken, communityId),
    db.prepare(`
      UPDATE community_memberships
      SET discord_role_ids_json = (
            SELECT st.role_ids_json FROM community_staff_sync_stage st
            WHERE st.community_id = community_memberships.community_id
              AND st.discord_id = community_memberships.discord_user_id
              AND st.lease_token = ?
          ),
          roles_checked_at = ?,
          roles_verified_at = ?,
          last_verified_at = ?,
          updated_at = ?
      WHERE community_id = ? AND organization_id = ? AND status = 'active'
        AND EXISTS (
          SELECT 1 FROM community_staff_sync_stage st
          WHERE st.community_id = community_memberships.community_id
            AND st.discord_id = community_memberships.discord_user_id
            AND st.lease_token = ?
        )
    `).bind(leaseToken, nowSeconds, nowSeconds, nowISO, nowISO, communityId, organizationId, leaseToken),
    db.prepare(`
      UPDATE community_memberships
      SET status = 'removed',
          discord_role_ids_json = '[]',
          roles_checked_at = ?,
          roles_verified_at = ?,
          updated_at = ?
      WHERE community_id = ? AND organization_id = ? AND status = 'active'
        AND EXISTS (
          SELECT 1 FROM organization_memberships om
          WHERE om.organization_id = community_memberships.organization_id
            AND om.discord_user_id = community_memberships.discord_user_id
            AND om.status = 'active'
        )
        AND NOT EXISTS (
          SELECT 1 FROM community_staff_sync_stage st
          WHERE st.community_id = community_memberships.community_id
            AND st.discord_id = community_memberships.discord_user_id
            AND st.lease_token = ?
        )
    `).bind(nowSeconds, nowSeconds, nowISO, communityId, organizationId, leaseToken),
    db.prepare(`
      INSERT INTO community_staff(
        community_id, discord_id, username, global_name, avatar, nickname,
        role_ids_json, role_title, rank, can_manage, status,
        first_seen_at, last_seen_at, roles_checked_at, sync_seen_at, roles_verified_at
      )
      SELECT st.community_id, st.discord_id, st.username, st.global_name,
        st.avatar, st.nickname, st.role_ids_json, st.role_title, st.rank,
        0, 'active', ?, ?, ?, ?, ?
      FROM community_staff_sync_stage st
      WHERE st.community_id = ? AND st.lease_token = ? AND st.is_staff = 1
      ON CONFLICT(community_id, discord_id) DO UPDATE SET
        username = excluded.username,
        global_name = excluded.global_name,
        avatar = excluded.avatar,
        nickname = excluded.nickname,
        role_ids_json = excluded.role_ids_json,
        role_title = excluded.role_title,
        rank = excluded.rank,
        can_manage = 0,
        status = 'active',
        last_seen_at = excluded.last_seen_at,
        roles_checked_at = excluded.roles_checked_at,
        sync_seen_at = excluded.sync_seen_at,
        roles_verified_at = excluded.roles_verified_at
    `).bind(nowISO, nowISO, nowSeconds, nowSeconds, nowSeconds, communityId, leaseToken),
    db.prepare(`
      UPDATE community_staff
      SET status = 'inactive'
      WHERE community_id = ? AND status = 'active'
        AND NOT EXISTS (
          SELECT 1 FROM community_staff_sync_stage st
          WHERE st.community_id = community_staff.community_id
            AND st.discord_id = community_staff.discord_id
            AND st.lease_token = ? AND st.is_staff = 1
        )
    `).bind(communityId, leaseToken),
    db.prepare(`
      DELETE FROM community_staff_sync_stage
      WHERE community_id = ? AND lease_token = ?
    `).bind(communityId, leaseToken)
  ]);
}

export async function syncCommunityStaff({
  db,
  communityId,
  organizationId,
  actorId,
  botToken,
  fetchImpl = fetch,
  now = Date.now()
}) {
  if (!db || typeof db.prepare !== "function" ||
      typeof communityId !== "string" || typeof organizationId !== "string" ||
      typeof actorId !== "string" || !DISCORD_ID.test(actorId) ||
      typeof botToken !== "string" || botToken.length < 20) {
    return Object.freeze({ ok: false, reason: "invalid_input" });
  }

  const nowSeconds = Math.floor(now / 1000);
  const nowISO = new Date(now).toISOString();
  const leaseToken = crypto.randomUUID();
  const lease = await acquireCommunityStaffSyncLease(db, {
    communityId, leaseToken, nowSeconds, leaseSeconds: 120
  });
  if (!lease.acquired) {
    return Object.freeze({ ok: false, reason: lease.reason || "sync_already_running" });
  }

  let outcome = "failed";
  let errorCode = "sync_failed";
  try {
    await db.prepare(`
      DELETE FROM community_staff_sync_stage WHERE community_id = ?
    `).bind(communityId).run();

    const community = await db.prepare(`
      SELECT discord_guild_id FROM communities
      WHERE community_id = ? AND organization_id = ? AND status = 'active'
      LIMIT 1
    `).bind(communityId, organizationId).first();
    if (!community || !DISCORD_ID.test(String(community.discord_guild_id || ""))) {
      errorCode = "community_unavailable";
      return Object.freeze({ ok: false, reason: errorCode });
    }

    const rolesResult = await db.prepare(`
      SELECT discord_role_id, display_name, rank, status
      FROM community_roles WHERE community_id = ? AND status = 'active'
      ORDER BY rank DESC, discord_role_id
      LIMIT 500
    `).bind(communityId).all();
    const configuredRoles = (rolesResult?.results || []).map(row => ({
      roleId: row.discord_role_id,
      displayName: row.display_name,
      rank: Number(row.rank || 0),
      status: row.status
    })).filter(role => DISCORD_ID.test(String(role.roleId || "")));

    const membershipResult = await db.prepare(`
      SELECT cm.discord_user_id
      FROM community_memberships cm
      JOIN organization_memberships om
        ON om.organization_id = cm.organization_id
       AND om.discord_user_id = cm.discord_user_id
       AND om.status = 'active'
      WHERE cm.community_id = ? AND cm.organization_id = ?
        AND cm.status = 'active'
      LIMIT 50000
    `).bind(communityId, organizationId).all();
    const eligibleMemberIds = new Set((membershipResult?.results || [])
      .map(row => row.discord_user_id)
      .filter(id => typeof id === "string" && DISCORD_ID.test(id)));

    const collected = await collectDiscordGuildMembers({
      guildId: community.discord_guild_id,
      botToken,
      fetchImpl
    });
    if (!collected.ok) {
      errorCode = collected.reason;
      return Object.freeze({ ok: false, reason: collected.reason, retryAfter: collected.retryAfter || null });
    }

    const rows = buildCommunityStaffStageRows({
      discordMembers: collected.members,
      eligibleMemberIds,
      configuredRoles,
      leaseToken,
      nowSeconds
    });
    const refreshed = await renewCommunityStaffSyncLease(db, {
      communityId, leaseToken, nowSeconds: Math.floor(Date.now() / 1000), leaseSeconds: 120
    });
    if (!refreshed) {
      errorCode = "sync_lease_lost";
      return Object.freeze({ ok: false, reason: errorCode });
    }

    await stageRows(db, communityId, rows);
    const stillOwner = await renewCommunityStaffSyncLease(db, {
      communityId, leaseToken, nowSeconds: Math.floor(Date.now() / 1000), leaseSeconds: 120
    });
    if (!stillOwner) {
      errorCode = "sync_lease_lost";
      return Object.freeze({ ok: false, reason: errorCode });
    }

    await finalizeSnapshot(db, {
      communityId, organizationId, leaseToken, actorId,
      nowSeconds: Math.floor(Date.now() / 1000),
      nowISO: new Date().toISOString()
    });
    outcome = "succeeded";
    errorCode = null;
    return Object.freeze({
      ok: true,
      scannedMembers: collected.members.length,
      eligibleMembers: rows.length,
      activeStaff: rows.filter(row => row.isStaff === 1).length,
      pages: collected.pages
    });
  } catch (error) {
    console.error("Community staff sync failed:", error?.message || error);
    return Object.freeze({ ok: false, reason: "sync_failed" });
  } finally {
    try {
      await db.prepare(`
        DELETE FROM community_staff_sync_stage
        WHERE community_id = ? AND lease_token = ?
      `).bind(communityId, leaseToken).run();
    } catch (error) {
      console.error("Community staff sync staging cleanup failed:", error?.message || error);
    }
    try {
      await releaseCommunityStaffSyncLease(db, {
        communityId,
        leaseToken,
        nowSeconds: Math.floor(Date.now() / 1000),
        outcome,
        errorCode
      });
    } catch (error) {
      console.error("Community staff sync lease release failed:", error?.message || error);
    }
  }
}
