-- v0.4.15：舊版 roles_checked_at 只代表嘗試時間，不能證明核實成功。
-- 清除舊核對快取，令現有職員在下一次請求時立即重新向 Discord 核實。
-- 不修改職員、角色設定、Session 或任何業務資料。
UPDATE staff
SET roles_checked_at = 0,
    roles_verified_at = 0;
