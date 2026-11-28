-- v0.3：營運稽核、網站訪問及在線狀態
ALTER TABLE staff ADD COLUMN presence_status TEXT NOT NULL DEFAULT 'offline'
  CHECK (presence_status IN ('online', 'offline', 'hidden'));
ALTER TABLE staff ADD COLUMN presence_updated_at TEXT;

CREATE TABLE IF NOT EXISTS site_visit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visitor_key_hash TEXT NOT NULL,
  actor_discord_id TEXT,
  path TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_site_visit_created
  ON site_visit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_site_visit_actor
  ON site_visit_logs(actor_discord_id, created_at DESC);

CREATE TABLE IF NOT EXISTS system_activity_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_discord_id TEXT,
  event_type TEXT NOT NULL,
  method TEXT,
  route TEXT,
  status_code INTEGER,
  details TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_system_activity_created
  ON system_activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_system_activity_actor
  ON system_activity_logs(actor_discord_id, created_at DESC);
