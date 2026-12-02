const DISCORD_ID = /^\d{17,20}$/;
const HASH = /^[a-f0-9]{64}$/;
const OPAQUE_ID = /^[A-Za-z0-9._:-]{1,128}$/;

const ORGANIZATION_INVITATION_SQL = `
  SELECT
    i.invitation_id, i.organization_id, i.invitee_discord_id,
    i.membership_role, i.token_hash, i.expires_at,
    o.slug AS organization_slug, o.display_name AS organization_name
  FROM organization_invitations i
  JOIN organizations o
    ON o.organization_id = i.organization_id AND o.status = 'active'
  JOIN organization_memberships issuer
    ON issuer.organization_id = i.organization_id
   AND issuer.discord_user_id = i.invited_by_discord_id
   AND issuer.status = 'active'
  WHERE i.status = 'pending' AND i.expires_at > ?
    AND NOT EXISTS (
      SELECT 1 FROM organization_memberships existing
      WHERE existing.organization_id = i.organization_id
        AND existing.discord_user_id = i.invitee_discord_id
    )
    AND `;

const COMMUNITY_INVITATION_SQL = `
  SELECT
    i.invitation_id, i.organization_id, i.community_id,
    i.invitee_discord_id, i.token_hash, i.expires_at,
    o.slug AS organization_slug, o.display_name AS organization_name,
    c.discord_guild_id, c.display_name AS community_name
  FROM community_invitations i
  JOIN organizations o
    ON o.organization_id = i.organization_id AND o.status = 'active'
  JOIN communities c
    ON c.community_id = i.community_id
   AND c.organization_id = i.organization_id
   AND c.status = 'active'
  JOIN organization_memberships target
    ON target.organization_id = i.organization_id
   AND target.discord_user_id = i.invitee_discord_id
   AND target.status = 'active'
  JOIN organization_memberships issuer
    ON issuer.organization_id = i.organization_id
   AND issuer.discord_user_id = i.invited_by_discord_id
   AND issuer.status = 'active'
  WHERE i.status = 'pending' AND i.expires_at > ?
    AND NOT EXISTS (
      SELECT 1 FROM community_memberships existing
      WHERE existing.community_id = i.community_id
        AND existing.discord_user_id = i.invitee_discord_id
        AND existing.status = 'active'
    )
    AND `;

function validInvitationInput({ invitationId, tokenHash, actorId, nowSeconds }) {
  return typeof invitationId === "string" && OPAQUE_ID.test(invitationId) &&
    typeof tokenHash === "string" && HASH.test(tokenHash) &&
    typeof actorId === "string" && DISCORD_ID.test(actorId) &&
    Number.isSafeInteger(nowSeconds) && nowSeconds > 0;
}

function affectedRows(result) {
  const value = result?.meta?.changes ?? result?.changes ?? 0;
  return Number(value);
}

export async function findPendingInvitationByToken(db, tokenHash, nowSeconds) {
  if (typeof tokenHash !== "string" || !HASH.test(tokenHash) ||
      !Number.isSafeInteger(nowSeconds) || nowSeconds <= 0) return null;

  const [organization, community] = await Promise.all([
    db.prepare(ORGANIZATION_INVITATION_SQL + "i.token_hash = ? LIMIT 1")
      .bind(nowSeconds, tokenHash).first(),
    db.prepare(COMMUNITY_INVITATION_SQL + "i.token_hash = ? LIMIT 1")
      .bind(nowSeconds, tokenHash).first()
  ]);
  // The same hash must never resolve to two invitation types.
  if (organization && community) return null;
  if (organization) return Object.freeze({ type: "organization", ...organization });
  if (community) return Object.freeze({ type: "community", ...community });
  return null;
}

export async function findPendingInvitationByState(db, stateRecord, actorId, nowSeconds) {
  if (!stateRecord || !["organization", "community"].includes(stateRecord.invitation_type) ||
      !validInvitationInput({
        invitationId: stateRecord.invitation_id,
        tokenHash: stateRecord.token_hash,
        actorId,
        nowSeconds
      })) return null;

  const type = stateRecord.invitation_type;
  const query = type === "organization" ? ORGANIZATION_INVITATION_SQL : COMMUNITY_INVITATION_SQL;
  const row = await db.prepare(query + "i.invitation_id = ? AND i.token_hash = ? AND i.invitee_discord_id = ? LIMIT 1")
    .bind(nowSeconds, stateRecord.invitation_id, stateRecord.token_hash, actorId).first();
  return row ? Object.freeze({ type, ...row }) : null;
}

export async function savePlatformInvitationOAuthState(db, {
  stateHash,
  browserNonceHash,
  invitation,
  nowSeconds
}) {
  if (typeof stateHash !== "string" || !HASH.test(stateHash) ||
      typeof browserNonceHash !== "string" || !HASH.test(browserNonceHash) ||
      !invitation || !["organization", "community"].includes(invitation.type) ||
      typeof invitation.invitation_id !== "string" ||
      typeof invitation.token_hash !== "string" || !HASH.test(invitation.token_hash) ||
      !Number.isSafeInteger(nowSeconds) || nowSeconds <= 0) {
    return false;
  }
  await db.prepare("DELETE FROM platform_invitation_oauth_states WHERE expires_at <= ?")
    .bind(nowSeconds).run();
  await db.prepare(`
    INSERT INTO platform_invitation_oauth_states(
      state_hash, browser_nonce_hash, invitation_type, invitation_id,
      token_hash, created_at, expires_at
    ) VALUES(?, ?, ?, ?, ?, ?, ?)
  `).bind(
    stateHash, browserNonceHash, invitation.type, invitation.invitation_id,
    invitation.token_hash, nowSeconds, nowSeconds + 600
  ).run();
  return true;
}

export async function consumePlatformInvitationOAuthState(db, {
  stateHash,
  browserNonceHash,
  nowSeconds
}) {
  if (typeof stateHash !== "string" || !HASH.test(stateHash) ||
      typeof browserNonceHash !== "string" || !HASH.test(browserNonceHash) ||
      !Number.isSafeInteger(nowSeconds) || nowSeconds <= 0) return null;

  return db.prepare(`
    DELETE FROM platform_invitation_oauth_states
    WHERE state_hash = ? AND browser_nonce_hash = ? AND expires_at > ?
    RETURNING invitation_type, invitation_id, token_hash
  `).bind(stateHash, browserNonceHash, nowSeconds).first();
}

export async function acceptOrganizationInvitation(db, {
  invitation,
  actorId,
  sessionTokenHash,
  sessionExpiresAt,
  nowSeconds,
  nowISO
}) {
  if (!invitation || invitation.type !== "organization" ||
      !validInvitationInput({
        invitationId: invitation.invitation_id,
        tokenHash: invitation.token_hash,
        actorId,
        nowSeconds
      }) ||
      typeof sessionTokenHash !== "string" || !HASH.test(sessionTokenHash) ||
      !Number.isSafeInteger(sessionExpiresAt) || sessionExpiresAt <= nowSeconds ||
      typeof nowISO !== "string") return false;

  const results = await db.batch([
    db.prepare(`
      UPDATE organization_invitations
      SET status = 'accepted', accepted_at = ?
      WHERE invitation_id = ? AND token_hash = ?
        AND invitee_discord_id = ? AND status = 'pending'
        AND expires_at > ?
        AND EXISTS (
          SELECT 1 FROM organizations o
          WHERE o.organization_id = organization_invitations.organization_id
            AND o.status = 'active'
        )
        AND EXISTS (
          SELECT 1 FROM organization_memberships issuer
          WHERE issuer.organization_id = organization_invitations.organization_id
            AND issuer.discord_user_id = organization_invitations.invited_by_discord_id
            AND issuer.status = 'active'
        )
        AND NOT EXISTS (
          SELECT 1 FROM organization_memberships existing
          WHERE existing.organization_id = organization_invitations.organization_id
            AND existing.discord_user_id = organization_invitations.invitee_discord_id
        )
    `).bind(nowISO, invitation.invitation_id, invitation.token_hash, actorId, nowSeconds),
    // Membership role is always 'member' here. Admin/owner authority must be
    // granted separately through explicit organization permission controls.
    db.prepare(`
      INSERT INTO organization_memberships(
        organization_id, discord_user_id, membership_role, status, created_at, updated_at
      )
      SELECT organization_id, invitee_discord_id, 'member', 'active', ?, ?
      FROM organization_invitations
      WHERE changes() = 1
        AND invitation_id = ? AND token_hash = ?
        AND invitee_discord_id = ? AND status = 'accepted' AND accepted_at = ?
    `).bind(nowISO, nowISO, invitation.invitation_id, invitation.token_hash, actorId, nowISO),
    db.prepare(`
      INSERT INTO sessions(token_hash, discord_id, expires_at, last_seen_at)
      SELECT ?, invitee_discord_id, ?, ?
      FROM organization_invitations
      WHERE changes() = 1
        AND invitation_id = ? AND token_hash = ?
        AND invitee_discord_id = ? AND status = 'accepted' AND accepted_at = ?
    `).bind(
      sessionTokenHash, sessionExpiresAt, nowSeconds,
      invitation.invitation_id, invitation.token_hash, actorId, nowISO
    )
  ]);
  return affectedRows(results?.[0]) === 1 &&
    affectedRows(results?.[1]) === 1 &&
    affectedRows(results?.[2]) === 1;
}

export async function acceptCommunityInvitation(db, {
  invitation,
  actorId,
  roleIds,
  nickname = null,
  sessionTokenHash,
  sessionExpiresAt,
  nowSeconds,
  nowISO
}) {
  if (!invitation || invitation.type !== "community" ||
      !validInvitationInput({
        invitationId: invitation.invitation_id,
        tokenHash: invitation.token_hash,
        actorId,
        nowSeconds
      }) ||
      !Array.isArray(roleIds) ||
      !roleIds.every(id => typeof id === "string" && DISCORD_ID.test(id)) ||
      typeof sessionTokenHash !== "string" || !HASH.test(sessionTokenHash) ||
      !Number.isSafeInteger(sessionExpiresAt) || sessionExpiresAt <= nowSeconds ||
      typeof nowISO !== "string" ||
      (nickname !== null && typeof nickname !== "string")) return false;

  const normalizedRoles = JSON.stringify([...new Set(roleIds)].sort());
  const results = await db.batch([
    db.prepare(`
      UPDATE community_invitations
      SET status = 'accepted', accepted_at = ?
      WHERE invitation_id = ? AND token_hash = ?
        AND invitee_discord_id = ? AND status = 'pending'
        AND expires_at > ?
        AND EXISTS (
          SELECT 1 FROM organizations o
          WHERE o.organization_id = community_invitations.organization_id
            AND o.status = 'active'
        )
        AND EXISTS (
          SELECT 1 FROM communities c
          WHERE c.community_id = community_invitations.community_id
            AND c.organization_id = community_invitations.organization_id
            AND c.status = 'active'
        )
        AND EXISTS (
          SELECT 1 FROM organization_memberships target
          WHERE target.organization_id = community_invitations.organization_id
            AND target.discord_user_id = community_invitations.invitee_discord_id
            AND target.status = 'active'
        )
        AND EXISTS (
          SELECT 1 FROM organization_memberships issuer
          WHERE issuer.organization_id = community_invitations.organization_id
            AND issuer.discord_user_id = community_invitations.invited_by_discord_id
            AND issuer.status = 'active'
        )
        AND NOT EXISTS (
          SELECT 1 FROM community_memberships existing
          WHERE existing.community_id = community_invitations.community_id
            AND existing.discord_user_id = community_invitations.invitee_discord_id
            AND existing.status = 'active'
        )
    `).bind(nowISO, invitation.invitation_id, invitation.token_hash, actorId, nowSeconds),
    db.prepare(`
      INSERT INTO community_memberships(
        community_id, organization_id, discord_user_id, status,
        joined_at, last_verified_at, created_at, updated_at,
        discord_role_ids_json, roles_checked_at, roles_verified_at
      )
      SELECT i.community_id, i.organization_id, i.invitee_discord_id, 'active',
        ?, ?, ?, ?, ?, ?, ?
      FROM community_invitations i
      WHERE changes() = 1
        AND i.invitation_id = ? AND i.token_hash = ?
        AND i.invitee_discord_id = ? AND i.status = 'accepted' AND i.accepted_at = ?
      ON CONFLICT(community_id, discord_user_id) DO UPDATE SET
        status = 'active',
        joined_at = excluded.joined_at,
        last_verified_at = excluded.last_verified_at,
        updated_at = excluded.updated_at,
        discord_role_ids_json = excluded.discord_role_ids_json,
        roles_checked_at = excluded.roles_checked_at,
        roles_verified_at = excluded.roles_verified_at,
        permission_version = community_memberships.permission_version + 1
      WHERE community_memberships.status <> 'active'
    `).bind(
      nowISO, nowISO, nowISO, nowISO, normalizedRoles, nowSeconds, nowSeconds,
      invitation.invitation_id, invitation.token_hash, actorId, nowISO
    ),
    db.prepare(`
      INSERT INTO sessions(token_hash, discord_id, expires_at, last_seen_at)
      SELECT ?, invitee_discord_id, ?, ?
      FROM community_invitations
      WHERE changes() = 1
        AND invitation_id = ? AND token_hash = ?
        AND invitee_discord_id = ? AND status = 'accepted' AND accepted_at = ?
    `).bind(
      sessionTokenHash, sessionExpiresAt, nowSeconds,
      invitation.invitation_id, invitation.token_hash, actorId, nowISO
    )
  ]);
  return affectedRows(results?.[0]) === 1 &&
    affectedRows(results?.[1]) === 1 &&
    affectedRows(results?.[2]) === 1;
}

export async function savePlatformLoginOAuthState(db, {
  stateHash,
  browserNonceHash,
  nowSeconds
}) {
  if (typeof stateHash !== "string" || !HASH.test(stateHash) ||
      typeof browserNonceHash !== "string" || !HASH.test(browserNonceHash) ||
      !Number.isSafeInteger(nowSeconds) || nowSeconds <= 0) return false;
  await db.prepare("DELETE FROM platform_login_oauth_states WHERE expires_at <= ?")
    .bind(nowSeconds).run();
  await db.prepare(`
    INSERT INTO platform_login_oauth_states(
      state_hash, browser_nonce_hash, created_at, expires_at
    ) VALUES(?, ?, ?, ?)
  `).bind(stateHash, browserNonceHash, nowSeconds, nowSeconds + 600).run();
  return true;
}

export async function consumePlatformLoginOAuthState(db, {
  stateHash,
  browserNonceHash,
  nowSeconds
}) {
  if (typeof stateHash !== "string" || !HASH.test(stateHash) ||
      typeof browserNonceHash !== "string" || !HASH.test(browserNonceHash) ||
      !Number.isSafeInteger(nowSeconds) || nowSeconds <= 0) return null;
  return db.prepare(`
    DELETE FROM platform_login_oauth_states
    WHERE state_hash = ? AND browser_nonce_hash = ? AND expires_at > ?
    RETURNING state_hash
  `).bind(stateHash, browserNonceHash, nowSeconds).first();
}

export async function createPlatformSessionForMember(db, {
  actorId,
  sessionTokenHash,
  sessionExpiresAt,
  nowSeconds
}) {
  if (typeof actorId !== "string" || !DISCORD_ID.test(actorId) ||
      typeof sessionTokenHash !== "string" || !HASH.test(sessionTokenHash) ||
      !Number.isSafeInteger(nowSeconds) || nowSeconds <= 0 ||
      !Number.isSafeInteger(sessionExpiresAt) ||
      sessionExpiresAt <= nowSeconds || sessionExpiresAt > nowSeconds + 12 * 60 * 60) {
    return false;
  }
  const results = await db.batch([
    db.prepare(`
      INSERT INTO sessions(token_hash, discord_id, expires_at, last_seen_at)
      SELECT ?, ?, ?, ?
      WHERE EXISTS (
        SELECT 1
        FROM organization_memberships om
        JOIN organizations o
          ON o.organization_id = om.organization_id
         AND o.status = 'active'
        WHERE om.discord_user_id = ? AND om.status = 'active'
      )
    `).bind(sessionTokenHash, actorId, sessionExpiresAt, nowSeconds, actorId)
  ]);
  return affectedRows(results?.[0]) === 1;
}
