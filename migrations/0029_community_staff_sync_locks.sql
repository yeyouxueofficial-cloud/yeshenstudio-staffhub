-- Independent lease per Discord community; a slow sync in one tenant must
-- never block or overwrite another tenant's synchronization.
CREATE TABLE community_staff_sync_locks (
  community_id TEXT PRIMARY KEY,
  lease_token TEXT UNIQUE,
  lease_expires_at INTEGER NOT NULL DEFAULT 0 CHECK (lease_expires_at >= 0),
  started_at INTEGER,
  last_completed_at INTEGER,
  last_status TEXT NOT NULL DEFAULT 'idle'
    CHECK (last_status IN ('idle', 'running', 'succeeded', 'failed')),
  last_error_code TEXT
    CHECK (last_error_code IS NULL OR length(last_error_code) BETWEEN 1 AND 80),
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  updated_at INTEGER NOT NULL CHECK (updated_at >= 0),
  FOREIGN KEY (community_id)
    REFERENCES communities(community_id) ON DELETE CASCADE
);

CREATE INDEX idx_community_staff_sync_locks_expiry
  ON community_staff_sync_locks(lease_expires_at, last_status);
