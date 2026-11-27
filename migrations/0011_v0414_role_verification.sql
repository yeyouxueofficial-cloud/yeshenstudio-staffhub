-- v0.4.14：記錄 Discord 身分組最近一次成功核實時間。
-- 舊資料以最後核對時間回填；不刪除或重寫既有職員／Session。
ALTER TABLE staff ADD COLUMN roles_verified_at INTEGER NOT NULL DEFAULT 0;
UPDATE staff
SET roles_verified_at = CASE
  WHEN roles_checked_at > 0 THEN roles_checked_at
  ELSE 0
END;
CREATE INDEX IF NOT EXISTS idx_staff_roles_verified
ON staff(roles_verified_at);
