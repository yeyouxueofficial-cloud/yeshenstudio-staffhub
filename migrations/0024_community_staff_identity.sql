-- Tenant-aware OAuth state and community-scoped staff identity.
-- Additive only; legacy staff, sessions and OAuth state rows remain untouched.

-- Role IDs are a verified snapshot for the selected Discord community.
-- Effective permissions are always derived from community_role_permissions.
ALTER TABLE community_memberships
  ADD COLUMN discord_role_ids_json TEXT NOT NULL DEFAULT '[]'
  CHECK (json_valid(discord_role_ids_json) AND json_type(discord_role_ids_json) = 'array');

ALTER TABLE community_memberships
  ADD COLUMN roles_checked_at INTEGER NOT NULL DEFAULT 0
  CHECK (roles_checked_at >= 0);

ALTER TABLE community_memberships
  ADD COLUMN roles_verified_at INTEGER NOT NULL DEFAULT 0
  CHECK (roles_verified_at >= 0);

ALTER TABLE oauth_states
  ADD COLUMN community_id TEXT
  REFERENCES communities(community_id) ON DELETE CASCADE;

CREATE INDEX idx_oauth_states_community_expiry
  ON oauth_states(community_id, expires_at);

-- role_title, rank and can_manage are display/compatibility metadata only.
-- Authorization must use community_role_permissions; can_manage is never a grant.
CREATE TABLE community_staff (
  community_id TEXT NOT NULL,
  discord_id TEXT NOT NULL
    CHECK (length(discord_id) BETWEEN 17 AND 20 AND discord_id NOT GLOB '*[^0-9]*'),
  username TEXT NOT NULL,
  global_name TEXT,
  avatar TEXT,
  nickname TEXT,
  role_ids_json TEXT NOT NULL DEFAULT '[]'
    CHECK (json_valid(role_ids_json) AND json_type(role_ids_json) = 'array'),
  role_title TEXT NOT NULL,
  rank INTEGER NOT NULL DEFAULT 0,
  can_manage INTEGER NOT NULL DEFAULT 0 CHECK (can_manage IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive')),
  first_seen_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  roles_checked_at INTEGER NOT NULL DEFAULT 0 CHECK (roles_checked_at >= 0),
  sync_seen_at INTEGER NOT NULL DEFAULT 0 CHECK (sync_seen_at >= 0),
  presence_status TEXT NOT NULL DEFAULT 'offline'
    CHECK (presence_status IN ('online', 'offline', 'hidden')),
  presence_updated_at TEXT,
  presence_hidden INTEGER NOT NULL DEFAULT 0 CHECK (presence_hidden IN (0, 1)),
  roles_verified_at INTEGER NOT NULL DEFAULT 0 CHECK (roles_verified_at >= 0),
  PRIMARY KEY (community_id, discord_id),
  FOREIGN KEY (community_id, discord_id)
    REFERENCES community_memberships(community_id, discord_user_id) ON DELETE CASCADE
);

CREATE INDEX idx_community_staff_status_rank
  ON community_staff(community_id, status, rank DESC, discord_id);
CREATE INDEX idx_community_staff_roles_verified
  ON community_staff(community_id, roles_verified_at);
CREATE INDEX idx_community_staff_sync_seen
  ON community_staff(community_id, sync_seen_at);

CREATE TABLE community_staff_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  community_id TEXT NOT NULL,
  staff_discord_id TEXT NOT NULL,
  action TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT,
  actor_discord_id TEXT NOT NULL
    CHECK (length(actor_discord_id) BETWEEN 17 AND 20 AND actor_discord_id NOT GLOB '*[^0-9]*'),
  created_at TEXT NOT NULL,
  FOREIGN KEY (community_id, staff_discord_id)
    REFERENCES community_staff(community_id, discord_id) ON DELETE CASCADE
);

CREATE INDEX idx_community_staff_history_scope
  ON community_staff_history(community_id, staff_discord_id, created_at DESC, id DESC);
