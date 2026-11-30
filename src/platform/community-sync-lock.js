const OPAQUE_ID = /^[A-Za-z0-9._:-]{1,128}$/;
const LEASE_TOKEN = /^[A-Za-z0-9_-]{32,128}$/;

function validTime(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function changes(result) {
  const count = Number(result?.meta?.changes ?? result?.changes ?? 0);
  return Number.isSafeInteger(count) && count > 0;
}

/**
 * Atomically acquire a community-specific sync lease.
 * A caller-supplied community ID is safe only after its tenant context has
 * already been resolved and authorized by the route layer.
 */
export async function acquireCommunityStaffSyncLease(db, {
  communityId,
  leaseToken,
  nowSeconds = Math.floor(Date.now() / 1000),
  leaseSeconds = 120
}) {
  if (!db || typeof db.prepare !== "function" ||
      typeof communityId !== "string" || !OPAQUE_ID.test(communityId) ||
      typeof leaseToken !== "string" || !LEASE_TOKEN.test(leaseToken) ||
      !validTime(nowSeconds) || !Number.isSafeInteger(leaseSeconds) ||
      leaseSeconds < 30 || leaseSeconds > 900) {
    return Object.freeze({ acquired: false, reason: "invalid_input" });
  }

  await db.prepare(`
    INSERT INTO community_staff_sync_locks(
      community_id, lease_token, lease_expires_at, started_at,
      last_status, last_error_code, attempt_count, updated_at
    ) VALUES(?, ?, ?, ?, 'running', NULL, 1, ?)
    ON CONFLICT(community_id) DO UPDATE SET
      lease_token = excluded.lease_token,
      lease_expires_at = excluded.lease_expires_at,
      started_at = excluded.started_at,
      last_status = 'running',
      last_error_code = NULL,
      attempt_count = community_staff_sync_locks.attempt_count + 1,
      updated_at = excluded.updated_at
    WHERE community_staff_sync_locks.lease_expires_at <= ?
  `).bind(
    communityId,
    leaseToken,
    nowSeconds + leaseSeconds,
    nowSeconds,
    nowSeconds,
    nowSeconds
  ).run();

  const row = await db.prepare(`
    SELECT lease_token, lease_expires_at
    FROM community_staff_sync_locks
    WHERE community_id = ?
    LIMIT 1
  `).bind(communityId).first();

  if (!row || row.lease_token !== leaseToken ||
      Number(row.lease_expires_at) !== nowSeconds + leaseSeconds) {
    return Object.freeze({ acquired: false, reason: "already_running" });
  }

  return Object.freeze({
    acquired: true,
    communityId,
    leaseToken,
    leaseExpiresAt: Number(row.lease_expires_at)
  });
}

/** Extend only the still-active lease owned by this exact token. */
export async function renewCommunityStaffSyncLease(db, {
  communityId,
  leaseToken,
  nowSeconds = Math.floor(Date.now() / 1000),
  leaseSeconds = 120
}) {
  if (!db || typeof db.prepare !== "function" ||
      typeof communityId !== "string" || !OPAQUE_ID.test(communityId) ||
      typeof leaseToken !== "string" || !LEASE_TOKEN.test(leaseToken) ||
      !validTime(nowSeconds) || !Number.isSafeInteger(leaseSeconds) ||
      leaseSeconds < 30 || leaseSeconds > 900) return false;

  const result = await db.prepare(`
    UPDATE community_staff_sync_locks
    SET lease_expires_at = ?, updated_at = ?
    WHERE community_id = ?
      AND lease_token = ?
      AND lease_expires_at > ?
      AND last_status = 'running'
  `).bind(nowSeconds + leaseSeconds, nowSeconds, communityId, leaseToken, nowSeconds).run();
  return changes(result);
}

/** Release only the lease owned by this exact token; stale workers cannot unlock a newer run. */
export async function releaseCommunityStaffSyncLease(db, {
  communityId,
  leaseToken,
  nowSeconds = Math.floor(Date.now() / 1000),
  outcome = "succeeded",
  errorCode = null
}) {
  if (!db || typeof db.prepare !== "function" ||
      typeof communityId !== "string" || !OPAQUE_ID.test(communityId) ||
      typeof leaseToken !== "string" || !LEASE_TOKEN.test(leaseToken) ||
      !validTime(nowSeconds) || !["succeeded", "failed"].includes(outcome) ||
      (errorCode !== null && (typeof errorCode !== "string" ||
        !/^[a-z0-9_:-]{1,80}$/.test(errorCode)))) return false;

  const result = await db.prepare(`
    UPDATE community_staff_sync_locks
    SET lease_token = NULL,
        lease_expires_at = 0,
        last_completed_at = ?,
        last_status = ?,
        last_error_code = ?,
        updated_at = ?
    WHERE community_id = ?
      AND lease_token = ?
      AND last_status = 'running'
  `).bind(
    nowSeconds, outcome, errorCode, nowSeconds, communityId, leaseToken
  ).run();
  return changes(result);
}
