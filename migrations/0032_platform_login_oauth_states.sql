-- One-time OAuth state for existing platform members signing in again.
-- Separate from invitation acceptance and legacy staff-only OAuth.
CREATE TABLE platform_login_oauth_states (
  state_hash TEXT PRIMARY KEY
    CHECK (length(state_hash) = 64 AND state_hash NOT GLOB '*[^a-f0-9]*'),
  browser_nonce_hash TEXT NOT NULL
    CHECK (length(browser_nonce_hash) = 64 AND browser_nonce_hash NOT GLOB '*[^a-f0-9]*'),
  created_at INTEGER NOT NULL CHECK (created_at > 0),
  expires_at INTEGER NOT NULL CHECK (expires_at > created_at AND expires_at <= created_at + 600)
);

CREATE INDEX idx_platform_login_oauth_expiry
  ON platform_login_oauth_states(expires_at);
