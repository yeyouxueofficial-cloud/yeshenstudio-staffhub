-- v0.2.14：為後台日誌常用日期、類型及訪客查找路徑補上索引。
-- 不修改或刪除任何既有日誌資料。
CREATE INDEX IF NOT EXISTS idx_site_visit_logs_created
ON site_visit_logs(created_at);

CREATE INDEX IF NOT EXISTS idx_site_visit_logs_visitor_id
ON site_visit_logs(visitor_key_hash, id DESC);

CREATE INDEX IF NOT EXISTS idx_system_activity_logs_created
ON system_activity_logs(created_at);

CREATE INDEX IF NOT EXISTS idx_system_activity_logs_event_created
ON system_activity_logs(event_type, created_at);

-- audit_logs 已有 idx_audit_created(created_at)，避免建立重複索引。
CREATE INDEX IF NOT EXISTS idx_audit_logs_action_created
ON audit_logs(action, created_at);
