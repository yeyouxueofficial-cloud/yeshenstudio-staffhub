-- Rebuild invitation tables to distinguish expiry from revocation and
-- enforce organization membership for community invitation issuers.
-- Migration 0025 is immutable; this migration upgrades its original schema.

CREATE TABLE organization_invitations_new (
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

INSERT INTO organization_invitations_new(
  invitation_id, organization_id, invitee_discord_id, membership_role,
  token_hash, status, invited_by_discord_id, expires_at, created_at,
  accepted_at, closed_at
)
SELECT
  invitation_id, organization_id, invitee_discord_id, membership_role,
  token_hash, status, invited_by_discord_id, expires_at, created_at,
  accepted_at, revoked_at
FROM organization_invitations;

DROP TABLE organization_invitations;
ALTER TABLE organization_invitations_new RENAME TO organization_invitations;

CREATE UNIQUE INDEX idx_org_invitations_one_pending_target
  ON organization_invitations(organization_id, invitee_discord_id)
  WHERE status = 'pending';
CREATE INDEX idx_org_invitations_token_status_expiry
  ON organization_invitations(token_hash, status, expires_at);
CREATE INDEX idx_org_invitations_org_status_expiry
  ON organization_invitations(organization_id, status, expires_at);

CREATE TABLE community_invitations_new (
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

INSERT INTO community_invitations_new(
  invitation_id, organization_id, community_id, invitee_discord_id,
  token_hash, status, invited_by_discord_id, expires_at, created_at,
  accepted_at, closed_at
)
SELECT
  invitation_id, organization_id, community_id, invitee_discord_id,
  token_hash, status, invited_by_discord_id, expires_at, created_at,
  accepted_at, revoked_at
FROM community_invitations;

DROP TABLE community_invitations;
ALTER TABLE community_invitations_new RENAME TO community_invitations;

CREATE UNIQUE INDEX idx_community_invitations_one_pending_target
  ON community_invitations(community_id, invitee_discord_id)
  WHERE status = 'pending';
CREATE INDEX idx_community_invitations_token_status_expiry
  ON community_invitations(token_hash, status, expires_at);
CREATE INDEX idx_community_invitations_scope_status_expiry
  ON community_invitations(organization_id, community_id, status, expires_at);
