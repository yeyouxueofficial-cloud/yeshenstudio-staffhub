-- Immutable, tenant-scoped audit trail for control-plane configuration changes.
CREATE TABLE platform_audit_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  organization_id TEXT NOT NULL,
  community_id TEXT,
  actor_discord_id TEXT NOT NULL
    CHECK (length(actor_discord_id) BETWEEN 17 AND 20 AND actor_discord_id NOT GLOB '*[^0-9]*'),
  action TEXT NOT NULL
    CHECK (length(action) BETWEEN 1 AND 100),
  target_type TEXT NOT NULL
    CHECK (length(target_type) BETWEEN 1 AND 80),
  target_id TEXT NOT NULL
    CHECK (length(target_id) BETWEEN 1 AND 160),
  details_json TEXT NOT NULL DEFAULT '{}'
    CHECK (json_valid(details_json) AND json_type(details_json) = 'object'),
  created_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(organization_id) ON DELETE CASCADE,
  FOREIGN KEY (community_id) REFERENCES communities(community_id) ON DELETE CASCADE
);

CREATE INDEX idx_platform_audit_events_scope_time
  ON platform_audit_events(organization_id, community_id, created_at DESC, id DESC);
CREATE INDEX idx_platform_audit_events_actor_time
  ON platform_audit_events(actor_discord_id, created_at DESC, id DESC);
