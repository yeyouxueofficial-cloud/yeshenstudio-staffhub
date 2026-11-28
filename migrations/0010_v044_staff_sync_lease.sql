-- v0.3.4：Discord 名冊同步租約及故障紀錄。
-- 僅新增欄位及索引，不修改或刪除既有名冊／同步資料。
ALTER TABLE staff_sync_state ADD COLUMN lease_token TEXT;
ALTER TABLE staff_sync_state ADD COLUMN lease_expires_at INTEGER;
ALTER TABLE staff_sync_state ADD COLUMN last_error TEXT;
CREATE INDEX IF NOT EXISTS idx_staff_sync_lease_expiry
ON staff_sync_state(lease_expires_at);
