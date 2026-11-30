const DISCORD_ID = /^\d{17,20}$/;
const COMMUNITY_ID = /^[A-Za-z0-9._:-]{1,128}$/;

/**
 * Provision the authenticated Discord user's membership in one known community.
 * The organization membership and active organization/community records are
 * checked server-side; client-supplied organization IDs are never accepted.
 */
export async function provisionCommunityMembership(db, {
  communityId,
  user,
  member,
  nowISO,
  nowSeconds
}) {
  if (typeof communityId !== "string" || !COMMUNITY_ID.test(communityId) ||
      !user || typeof user.id !== "string" || !DISCORD_ID.test(user.id) ||
      typeof user.username !== "string" || user.username.length < 1 || user.username.length > 64 ||
      !member || !Array.isArray(member.roleIds) ||
      !member.roleIds.every(id => typeof id === "string" && DISCORD_ID.test(id)) ||
      typeof nowISO !== "string" || !Number.isSafeInteger(nowSeconds) || nowSeconds <= 0) {
    return Object.freeze({ ok: false, reason: "invalid_input" });
  }

  const community = await db.prepare(`
    SELECT c.community_id, c.organization_id
    FROM communities c
    JOIN organizations o ON o.organization_id = c.organization_id
    WHERE c.community_id = ?
      AND c.status = 'active'
      AND o.status = 'active'
    LIMIT 1
  `).bind(communityId).first();
  if (!community) return Object.freeze({ ok: false, reason: "community_unavailable" });

  const organizationMembership = await db.prepare(`
    SELECT membership_role
    FROM organization_memberships
    WHERE organization_id = ? AND discord_user_id = ? AND status = 'active'
    LIMIT 1
  `).bind(community.organization_id, user.id).first();
  if (!organizationMembership) {
    return Object.freeze({ ok: false, reason: "organization_membership_required" });
  }

  const roleIds = [...new Set(member.roleIds)].sort();
  const roleIdsJson = JSON.stringify(roleIds);
  const existingMembership = await db.prepare(`
    SELECT permission_version, discord_role_ids_json, status, joined_at
    FROM community_memberships
    WHERE community_id = ? AND discord_user_id = ?
    LIMIT 1
  `).bind(community.community_id, user.id).first();

  const rolesChanged = !existingMembership ||
    existingMembership.discord_role_ids_json !== roleIdsJson ||
    existingMembership.status !== "active";
  const permissionVersion = existingMembership
    ? Number(existingMembership.permission_version || 0) + (rolesChanged ? 1 : 0)
    : 1;
  const joinedAt = existingMembership?.joined_at || nowISO;

  await db.prepare(`
    INSERT INTO community_memberships(
      community_id, organization_id, discord_user_id, status,
      permission_version, discord_role_ids_json, roles_checked_at,
      roles_verified_at, joined_at, last_verified_at, created_at, updated_at
    ) VALUES(?,?,?,'active',?,?,?,?,?,?,?,?)
    ON CONFLICT(community_id, discord_user_id) DO UPDATE SET
      status='active',
      permission_version=excluded.permission_version,
      discord_role_ids_json=excluded.discord_role_ids_json,
      roles_checked_at=excluded.roles_checked_at,
      roles_verified_at=excluded.roles_verified_at,
      last_verified_at=excluded.last_verified_at,
      updated_at=excluded.updated_at
  `).bind(
    community.community_id,
    community.organization_id,
    user.id,
    permissionVersion,
    roleIdsJson,
    nowSeconds,
    nowSeconds,
    joinedAt,
    nowISO,
    nowISO,
    nowISO
  ).run();

  const staffRole = await db.prepare(`
    SELECT cr.display_name, cr.rank
    FROM json_each(?) AS role
    JOIN community_roles cr
      ON cr.community_id = ?
     AND cr.discord_role_id = CAST(role.value AS TEXT)
     AND cr.status = 'active'
    WHERE EXISTS (
      SELECT 1
      FROM community_role_permissions p
      WHERE p.community_id = cr.community_id
        AND p.discord_role_id = cr.discord_role_id
        AND p.permission = 'staff.view'
        AND p.granted = 1
    )
    ORDER BY cr.rank DESC, cr.discord_role_id
    LIMIT 1
  `).bind(roleIdsJson, community.community_id).first();

  const avatar = typeof user.avatar === "string" && /^[A-Za-z0-9_]{1,128}$/.test(user.avatar)
    ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`
    : null;
  const nickname = typeof member.nickname === "string" ? member.nickname.slice(0, 100) : null;
  const globalName = typeof user.global_name === "string" ? user.global_name.slice(0, 100) : null;

  const existingStaff = await db.prepare(`
    SELECT first_seen_at, role_ids_json, role_title, rank, status
    FROM community_staff
    WHERE community_id = ? AND discord_id = ?
    LIMIT 1
  `).bind(community.community_id, user.id).first();

  if (staffRole) {
    const firstSeenAt = existingStaff?.first_seen_at || nowISO;

    await db.prepare(`
      INSERT INTO community_staff(
        community_id, discord_id, username, global_name, avatar, nickname,
        role_ids_json, role_title, rank, can_manage, status,
        first_seen_at, last_seen_at, roles_checked_at, sync_seen_at,
        presence_status, presence_hidden, roles_verified_at
      ) VALUES(?,?,?,?,?,?,?,?,?,0,'active',?,?,?,0,'offline',0,?)
      ON CONFLICT(community_id, discord_id) DO UPDATE SET
        username=excluded.username,
        global_name=excluded.global_name,
        avatar=excluded.avatar,
        nickname=excluded.nickname,
        role_ids_json=excluded.role_ids_json,
        role_title=excluded.role_title,
        rank=excluded.rank,
        can_manage=0,
        status='active',
        last_seen_at=excluded.last_seen_at,
        roles_checked_at=excluded.roles_checked_at,
        roles_verified_at=excluded.roles_verified_at
    `).bind(
      community.community_id,
      user.id,
      user.username,
      globalName,
      avatar,
      nickname,
      roleIdsJson,
      staffRole.display_name,
      Number(staffRole.rank || 0),
      firstSeenAt,
      nowISO,
      nowSeconds,
      nowSeconds
    ).run();

    const staffChanged = !existingStaff ||
      existingStaff.status !== "active" ||
      existingStaff.role_ids_json !== roleIdsJson ||
      existingStaff.role_title !== staffRole.display_name ||
      Number(existingStaff.rank || 0) !== Number(staffRole.rank || 0);
    if (staffChanged) {
      await db.prepare(`
        INSERT INTO community_staff_history(
          community_id, staff_discord_id, action, old_value, new_value,
          actor_discord_id, created_at
        ) VALUES(?, ?, 'role_sync', ?, ?, ?, ?)
      `).bind(
        community.community_id,
        user.id,
        existingStaff ? JSON.stringify({
          status: existingStaff.status,
          roleIds: JSON.parse(existingStaff.role_ids_json || "[]"),
          roleTitle: existingStaff.role_title,
          rank: Number(existingStaff.rank || 0)
        }) : null,
        JSON.stringify({
          status: "active",
          roleIds,
          roleTitle: staffRole.display_name,
          rank: Number(staffRole.rank || 0)
        }),
        user.id,
        nowISO
      ).run();
    }
  } else if (existingStaff) {
    await db.prepare(`
      UPDATE community_staff
      SET status='inactive',
          role_ids_json=?,
          roles_checked_at=?,
          roles_verified_at=?,
          last_seen_at=?
      WHERE community_id=? AND discord_id=?
    `).bind(
      roleIdsJson,
      nowSeconds,
      nowSeconds,
      nowISO,
      community.community_id,
      user.id
    ).run();

    if (existingStaff.status === "active") {
      await db.prepare(`
        INSERT INTO community_staff_history(
          community_id, staff_discord_id, action, old_value, new_value,
          actor_discord_id, created_at
        ) VALUES(?, ?, 'staff_access_revoked', ?, ?, ?, ?)
      `).bind(
        community.community_id,
        user.id,
        JSON.stringify({
          status: "active",
          roleIds: JSON.parse(existingStaff.role_ids_json || "[]"),
          roleTitle: existingStaff.role_title,
          rank: Number(existingStaff.rank || 0)
        }),
        JSON.stringify({ status: "inactive", roleIds }),
        user.id,
        nowISO
      ).run();
    }
  }

  return Object.freeze({
    ok: true,
    organizationId: community.organization_id,
    communityId: community.community_id,
    roleIds: Object.freeze(roleIds),
    permissionVersion,
    staffEnabled: Boolean(staffRole)
  });
}
