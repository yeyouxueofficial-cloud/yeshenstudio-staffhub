const TOKEN_HASH = /^[a-f0-9]{64}$/i;
const DISCORD_ID = /^\d{17,20}$/;

/**
 * Authenticate the platform-level Discord identity independently of legacy
 * Staff Hub staff-row membership. Tenant membership is resolved separately.
 */
export async function resolvePlatformSession(db, {
  tokenHash,
  nowSeconds = Math.floor(Date.now() / 1000),
  maxIdleSeconds = 30 * 60
}) {
  if (typeof tokenHash !== "string" || !TOKEN_HASH.test(tokenHash)) return null;
  if (!Number.isSafeInteger(nowSeconds) || !Number.isSafeInteger(maxIdleSeconds) ||
      maxIdleSeconds < 1) return null;

  const row = await db.prepare(`
    SELECT discord_id, expires_at, last_seen_at
    FROM sessions
    WHERE token_hash = ?
    LIMIT 1
  `).bind(tokenHash).first();

  if (!row || typeof row.discord_id !== "string" || !DISCORD_ID.test(row.discord_id)) return null;

  const expiresAt = Number(row.expires_at);
  const lastSeenAt = Number(row.last_seen_at);
  if (!Number.isSafeInteger(expiresAt) || !Number.isSafeInteger(lastSeenAt)) return null;
  if (expiresAt <= nowSeconds || lastSeenAt <= 0 ||
      nowSeconds - lastSeenAt > maxIdleSeconds || lastSeenAt > nowSeconds + 60) {
    return null;
  }

  return Object.freeze({
    actorId: row.discord_id,
    sessionId: tokenHash,
    expiresAt,
    lastSeenAt
  });
}
