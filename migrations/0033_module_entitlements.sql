-- Explicit per-community module access and configuration.
-- Absence of a row means the module is not enabled.
CREATE TABLE module_entitlements (
  community_id TEXT NOT NULL,
  module_key TEXT NOT NULL
    CHECK (length(module_key) BETWEEN 2 AND 80 AND module_key = lower(module_key)),
  status TEXT NOT NULL DEFAULT 'disabled'
    CHECK (status IN ('enabled','disabled','suspended','expired')),
  configuration_json TEXT NOT NULL DEFAULT '{}'
    CHECK (json_valid(configuration_json) AND json_type(configuration_json) = 'object'),
  starts_at TEXT,
  expires_at TEXT,
  updated_by_discord_id TEXT
    CHECK (updated_by_discord_id IS NULL OR (length(updated_by_discord_id) BETWEEN 17 AND 20 AND updated_by_discord_id NOT GLOB '*[^0-9]*')),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (community_id, module_key),
  FOREIGN KEY (community_id)
    REFERENCES communities(community_id) ON DELETE CASCADE
);

CREATE INDEX idx_module_entitlements_status_expiry
  ON module_entitlements(status, expires_at, community_id);
