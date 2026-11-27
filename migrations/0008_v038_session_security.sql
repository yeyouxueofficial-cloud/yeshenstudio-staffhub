-- v0.3.8: server-enforced idle session timeout metadata.
-- Preserve existing sessions at migration time; they will still obey the new
-- 12-hour absolute lifetime on their next authenticated request.
ALTER TABLE sessions ADD COLUMN last_seen_at INTEGER NOT NULL DEFAULT 0;

UPDATE sessions
SET last_seen_at = CAST(strftime('%s', 'now') AS INTEGER)
WHERE last_seen_at = 0;

CREATE INDEX IF NOT EXISTS idx_sessions_discord_expiry
ON sessions(discord_id, expires_at);
