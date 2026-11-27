-- Discord 身分組最後核對時間
ALTER TABLE staff
ADD COLUMN roles_checked_at INTEGER NOT NULL DEFAULT 0;

-- 方便尋找需要重新核對的職員
CREATE INDEX IF NOT EXISTS idx_staff_roles_checked
ON staff(roles_checked_at);
