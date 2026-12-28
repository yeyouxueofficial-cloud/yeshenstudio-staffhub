-- One-time nonce claims for the authenticated Bot registry snapshot endpoint.
-- Nonces are retained beyond the maximum accepted clock-skew window so a signed
-- request cannot be replayed while its timestamp remains acceptable.

CREATE TABLE bot_registry_sync_nonces (
  nonce TEXT PRIMARY KEY
    CHECK (length(nonce) BETWEEN 32 AND 64 AND nonce = lower(nonce)
      AND nonce NOT GLOB '*[^0-9a-f]*'),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK (expires_at > created_at)
);

CREATE INDEX idx_bot_registry_sync_nonces_expiry
  ON bot_registry_sync_nonces(expires_at);
