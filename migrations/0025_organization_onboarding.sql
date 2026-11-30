-- Organization/community onboarding primitives.
-- Invitation tokens are stored as hashes; invitee Discord IDs are explicit.
-- Role names are not permissions: every organization action requires a mapped grant.

CREATE TABLE organization_role_permissions (
  organization_id TEXT NOT NULL,
  membership_role TEXT NOT NULL
    CHECK (membership_role IN ('owner', 'admin', 'member')),
  permission TEXT NOT NULL
    CHECK (length(permission) BETWEEN 1 AND 120),
  granted INTEGER NOT NULL CHECK (granted IN (0, 1)),
  updated_by_discord_id TEXT
    CHECK (updated_by_discord_id IS NULL OR (length(updated_by_discord_id) BETWEEN 17 AND 20 AND updated_by_discord_id NOT GLOB '*[^0-9]*')),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (organization_id, membership_role, permission),
  FOREIGN KEY (organization_id)
    REFERENCES organizations(organization_id) ON DELETE CASCADE
);

CREATE INDEX idx_org_role_permissions_lookup
  ON organization_role_permissions(organization_id, membership_role, permission, granted);

CREATE TABLE organization_invitations (
  invitation_id TEXT PRIMARY KEY
    CHECK (length(invitation_id) BETWEEN 1 AND 128),
  organization_id TEXT NOT NULL,
  invitee_discord_id TEXT NOT NULL
    CHECK (length(invitee_discord_id) BETWEEN 17 AND 20 AND invitee_discord_id NOT GLOB '*[^0-9]*'),
  membership_role TEXT NOT NULL DEFAULT 'member'
    CHECK (membership_role IN ('admin', 'member')),
  token_hash TEXT NOT NULL UNIQUE
    CHECK (length(token_hash) = 64 AND token_hash NOT GLOB '*[^a-f0-9]*'),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  invited_by_discord_id TEXT NOT NULL
    CHECK (length(invited_by_discord_id) BETWEEN 17 AND 20 AND invited_by_discord_id NOT GLOB '*[^0-9]*'),
  expires_at INTEGER NOT NULL CHECK (expires_at > 0),
  created_at TEXT NOT NULL,
  accepted_at TEXT,
  closed_at TEXT,
  CHECK (invited_by_discord_id <> invitee_discord_id),
  CHECK (
    (status = 'pending' AND accepted_at IS NULL AND closed_at IS NULL) OR
    (status = 'accepted' AND accepted_at IS NOT NULL AND closed_at IS NULL) OR
    (status IN ('revoked', 'expired') AND accepted_at IS NULL AND closed_at IS NOT NULL)
  ),
  FOREIGN KEY (organization_id)
    REFERENCES organizations(organization_id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX idx_org_invitations_one_pending_target
  ON organization_invitations(organization_id, invitee_discord_id)
  WHERE status = 'pending';
CREATE INDEX idx_org_invitations_token_status_expiry
  ON organization_invitations(token_hash, status, expires_at);
CREATE INDEX idx_org_invitations_org_status_expiry
  ON organization_invitations(organization_id, status, expires_at);

CREATE TABLE community_invitations (
  invitation_id TEXT PRIMARY KEY
    CHECK (length(invitation_id) BETWEEN 1 AND 128),
  organization_id TEXT NOT NULL,
  community_id TEXT NOT NULL,
  invitee_discord_id TEXT NOT NULL
    CHECK (length(invitee_discord_id) BETWEEN 17 AND 20 AND invitee_discord_id NOT GLOB '*[^0-9]*'),
  token_hash TEXT NOT NULL UNIQUE
    CHECK (length(token_hash) = 64 AND token_hash NOT GLOB '*[^a-f0-9]*'),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  invited_by_discord_id TEXT NOT NULL
    CHECK (length(invited_by_discord_id) BETWEEN 17 AND 20 AND invited_by_discord_id NOT GLOB '*[^0-9]*'),
  expires_at INTEGER NOT NULL CHECK (expires_at > 0),
  created_at TEXT NOT NULL,
  accepted_at TEXT,
  closed_at TEXT,
  CHECK (invited_by_discord_id <> invitee_discord_id),
  CHECK (
    (status = 'pending' AND accepted_at IS NULL AND closed_at IS NULL) OR
    (status = 'accepted' AND accepted_at IS NOT NULL AND closed_at IS NULL) OR
    (status IN ('revoked', 'expired') AND accepted_at IS NULL AND closed_at IS NOT NULL)
  ),
  FOREIGN KEY (community_id, organization_id)
    REFERENCES communities(community_id, organization_id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id, invitee_discord_id)
    REFERENCES organization_memberships(organization_id, discord_user_id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id, invited_by_discord_id)
    REFERENCES organization_memberships(organization_id, discord_user_id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX idx_community_invitations_one_pending_target
  ON community_invitations(community_id, invitee_discord_id)
  WHERE status = 'pending';
CREATE INDEX idx_community_invitations_token_status_expiry
  ON community_invitations(token_hash, status, expires_at);
CREATE INDEX idx_community_invitations_scope_status_expiry
  ON community_invitations(organization_id, community_id, status, expires_at);
