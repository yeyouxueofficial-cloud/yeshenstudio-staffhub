-- Staging area for complete Discord member snapshots.
-- Live memberships/staff are changed only after pagination and staging complete.
CREATE TABLE community_staff_sync_stage (
  community_id TEXT NOT NULL,
  lease_token TEXT NOT NULL
    CHECK (length(lease_token) BETWEEN 32 AND 128),
  discord_id TEXT NOT NULL
    CHECK (length(discord_id) BETWEEN 17 AND 20 AND discord_id NOT GLOB '*[^0-9]*'),
  username TEXT NOT NULL
    CHECK (length(username) BETWEEN 1 AND 100),
  global_name TEXT,
  avatar TEXT,
  nickname TEXT,
  role_ids_json TEXT NOT NULL
    CHECK (json_valid(role_ids_json) AND json_type(role_ids_json) = 'array'),
  role_title TEXT NOT NULL
    CHECK (length(role_title) BETWEEN 1 AND 100),
  rank INTEGER NOT NULL DEFAULT 0,
  is_staff INTEGER NOT NULL CHECK (is_staff IN (0, 1)),
  captured_at INTEGER NOT NULL CHECK (captured_at > 0),
  PRIMARY KEY (community_id, lease_token, discord_id),
  FOREIGN KEY (community_id)
    REFERENCES community_staff_sync_locks(community_id) ON DELETE CASCADE
);

CREATE INDEX idx_community_staff_sync_stage_run
  ON community_staff_sync_stage(community_id, lease_token, is_staff);
