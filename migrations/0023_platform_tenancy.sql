-- v0.6 platform foundation: organization/community registry and explicit platform grants.
-- Additive only: no legacy rows are backfilled and no existing table is altered.
-- Existing single-community behavior remains authoritative until a reviewed backfill
-- and tenant-scoped route migration are completed.

CREATE TABLE organizations (
  organization_id TEXT PRIMARY KEY
    CHECK (length(organization_id) BETWEEN 1 AND 128),
  slug TEXT NOT NULL UNIQUE COLLATE NOCASE
    CHECK (length(slug) BETWEEN 2 AND 80 AND slug = lower(slug)),
  display_name TEXT NOT NULL
    CHECK (length(display_name) BETWEEN 1 AND 120),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended', 'closed')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE organization_memberships (
  organization_id TEXT NOT NULL,
  discord_user_id TEXT NOT NULL
    CHECK (length(discord_user_id) BETWEEN 17 AND 20 AND discord_user_id NOT GLOB '*[^0-9]*'),
  membership_role TEXT NOT NULL DEFAULT 'member'
    CHECK (membership_role IN ('owner', 'admin', 'member')),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended', 'removed')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (organization_id, discord_user_id),
  FOREIGN KEY (organization_id)
    REFERENCES organizations(organization_id) ON DELETE CASCADE
);

CREATE INDEX idx_org_memberships_actor_status
  ON organization_memberships(discord_user_id, status, organization_id);

CREATE TABLE communities (
  community_id TEXT PRIMARY KEY
    CHECK (length(community_id) BETWEEN 1 AND 128),
  organization_id TEXT NOT NULL,
  discord_guild_id TEXT NOT NULL UNIQUE
    CHECK (length(discord_guild_id) BETWEEN 17 AND 20 AND discord_guild_id NOT GLOB '*[^0-9]*'),
  display_name TEXT NOT NULL
    CHECK (length(display_name) BETWEEN 1 AND 120),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended', 'uninstalled')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (community_id, organization_id),
  FOREIGN KEY (organization_id)
    REFERENCES organizations(organization_id) ON DELETE CASCADE
);

CREATE INDEX idx_communities_org_status
  ON communities(organization_id, status, community_id);

CREATE TABLE community_memberships (
  community_id TEXT NOT NULL,
  organization_id TEXT NOT NULL,
  discord_user_id TEXT NOT NULL
    CHECK (length(discord_user_id) BETWEEN 17 AND 20 AND discord_user_id NOT GLOB '*[^0-9]*'),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended', 'removed')),
  permission_version INTEGER NOT NULL DEFAULT 0
    CHECK (permission_version >= 0),
  joined_at TEXT,
  last_verified_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (community_id, discord_user_id),
  FOREIGN KEY (community_id, organization_id)
    REFERENCES communities(community_id, organization_id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id, discord_user_id)
    REFERENCES organization_memberships(organization_id, discord_user_id) ON DELETE CASCADE
);

CREATE INDEX idx_community_memberships_actor_status
  ON community_memberships(discord_user_id, status, community_id);
CREATE INDEX idx_community_memberships_org_community_status
  ON community_memberships(organization_id, community_id, status);

CREATE TABLE community_roles (
  community_id TEXT NOT NULL,
  discord_role_id TEXT NOT NULL
    CHECK (length(discord_role_id) BETWEEN 17 AND 20 AND discord_role_id NOT GLOB '*[^0-9]*'),
  display_name TEXT NOT NULL
    CHECK (length(display_name) BETWEEN 1 AND 100),
  rank INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'disabled')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (community_id, discord_role_id),
  FOREIGN KEY (community_id)
    REFERENCES communities(community_id) ON DELETE CASCADE
);

CREATE TABLE community_role_permissions (
  community_id TEXT NOT NULL,
  discord_role_id TEXT NOT NULL,
  permission TEXT NOT NULL
    CHECK (length(permission) BETWEEN 1 AND 120),
  granted INTEGER NOT NULL CHECK (granted IN (0, 1)),
  updated_by_discord_id TEXT
    CHECK (updated_by_discord_id IS NULL OR (length(updated_by_discord_id) BETWEEN 17 AND 20 AND updated_by_discord_id NOT GLOB '*[^0-9]*')),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (community_id, discord_role_id, permission),
  FOREIGN KEY (community_id, discord_role_id)
    REFERENCES community_roles(community_id, discord_role_id) ON DELETE CASCADE
);

CREATE INDEX idx_community_role_permissions_permission
  ON community_role_permissions(community_id, permission, granted);

CREATE TABLE platform_access_grants (
  grant_id TEXT PRIMARY KEY
    CHECK (length(grant_id) BETWEEN 1 AND 128),
  actor_discord_id TEXT NOT NULL
    CHECK (length(actor_discord_id) BETWEEN 17 AND 20 AND actor_discord_id NOT GLOB '*[^0-9]*'),
  scope_type TEXT NOT NULL
    CHECK (scope_type IN ('platform', 'organization', 'community')),
  organization_id TEXT,
  community_id TEXT,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'revoked')),
  reason TEXT NOT NULL
    CHECK (length(reason) BETWEEN 10 AND 1000),
  granted_by_discord_id TEXT NOT NULL
    CHECK (length(granted_by_discord_id) BETWEEN 17 AND 20 AND granted_by_discord_id NOT GLOB '*[^0-9]*'),
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  revoked_at TEXT,
  CHECK (actor_discord_id <> granted_by_discord_id),
  CHECK (
    (scope_type = 'platform' AND organization_id IS NULL AND community_id IS NULL) OR
    (scope_type = 'organization' AND organization_id IS NOT NULL AND community_id IS NULL) OR
    (scope_type = 'community' AND organization_id IS NOT NULL AND community_id IS NOT NULL)
  ),
  FOREIGN KEY (organization_id)
    REFERENCES organizations(organization_id) ON DELETE CASCADE,
  FOREIGN KEY (community_id, organization_id)
    REFERENCES communities(community_id, organization_id) ON DELETE CASCADE
);

CREATE INDEX idx_platform_access_grants_actor_status_expiry
  ON platform_access_grants(actor_discord_id, status, expires_at);
CREATE INDEX idx_platform_access_grants_org_status
  ON platform_access_grants(organization_id, status, expires_at);

CREATE TABLE platform_access_grant_actions (
  grant_id TEXT NOT NULL,
  action TEXT NOT NULL
    CHECK (length(action) BETWEEN 1 AND 120),
  PRIMARY KEY (grant_id, action),
  FOREIGN KEY (grant_id)
    REFERENCES platform_access_grants(grant_id) ON DELETE CASCADE
);
