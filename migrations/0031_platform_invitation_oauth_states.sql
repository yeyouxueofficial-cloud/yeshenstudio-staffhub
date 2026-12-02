-- Dedicated, one-time OAuth state for platform invitation acceptance.
-- Only SHA-256 hashes are stored; raw invite tokens and browser nonces never enter D1.
CREATE TABLE platform_invitation_oauth_states (
  state_hash TEXT PRIMARY KEY
    CHECK (length(state_hash) = 64 AND state_hash NOT GLOB '*[^a-f0-9]*'),
  browser_nonce_hash TEXT NOT NULL
    CHECK (length(browser_nonce_hash) = 64 AND browser_nonce_hash NOT GLOB '*[^a-f0-9]*'),
  invitation_type TEXT NOT NULL
    CHECK (invitation_type IN ('organization', 'community')),
  invitation_id TEXT NOT NULL
    CHECK (length(invitation_id) BETWEEN 1 AND 128),
  token_hash TEXT NOT NULL
    CHECK (length(token_hash) = 64 AND token_hash NOT GLOB '*[^a-f0-9]*'),
  created_at INTEGER NOT NULL CHECK (created_at > 0),
  expires_at INTEGER NOT NULL CHECK (expires_at > created_at AND expires_at <= created_at + 600)
);

CREATE INDEX idx_platform_invitation_oauth_expiry
  ON platform_invitation_oauth_states(expires_at);
