-- Reconcile legacy migrations that were applied manually before Wrangler
-- migration tracking was enabled. Only mark a migration as applied when its
-- resulting schema is already present. No application data is modified.

INSERT OR IGNORE INTO d1_migrations (name)
SELECT '0003_role_refresh.sql'
WHERE EXISTS (
  SELECT 1 FROM pragma_table_info('staff') WHERE name = 'roles_checked_at'
);

INSERT OR IGNORE INTO d1_migrations (name)
SELECT '0004_v03_core.sql'
WHERE
  EXISTS (SELECT 1 FROM pragma_table_info('contributions') WHERE name = 'status')
  AND EXISTS (SELECT 1 FROM pragma_table_info('contributions') WHERE name = 'return_reason')
  AND EXISTS (SELECT 1 FROM pragma_table_info('staff') WHERE name = 'sync_seen_at')
  AND EXISTS (SELECT 1 FROM pragma_table_info('suggestions') WHERE name = 'is_deleted')
  AND EXISTS (SELECT 1 FROM pragma_table_info('polls') WHERE name = 'is_deleted')
  AND EXISTS (SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'contribution_reviews')
  AND EXISTS (SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'contribution_history')
  AND EXISTS (SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'staff_sync_state');

INSERT OR IGNORE INTO d1_migrations (name)
SELECT '0005_v04_audit_presence.sql'
WHERE
  EXISTS (SELECT 1 FROM pragma_table_info('staff') WHERE name = 'presence_status')
  AND EXISTS (SELECT 1 FROM pragma_table_info('staff') WHERE name = 'presence_updated_at')
  AND EXISTS (SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'site_visit_logs')
  AND EXISTS (SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'system_activity_logs');

INSERT OR IGNORE INTO d1_migrations (name)
SELECT '0006_v032_presence_privacy.sql'
WHERE EXISTS (
  SELECT 1 FROM pragma_table_info('staff') WHERE name = 'presence_hidden'
);

INSERT OR IGNORE INTO d1_migrations (name)
SELECT '0007_v035_visitor_tracking.sql'
WHERE EXISTS (
  SELECT 1 FROM pragma_table_info('site_visit_logs') WHERE name = 'user_agent'
);
