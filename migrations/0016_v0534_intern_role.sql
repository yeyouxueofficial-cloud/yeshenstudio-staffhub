-- v0.4.34：新增實習身分組，僅授予各功能的查看權限。
-- 未列出的權限沒有資料列，依後端預設拒絕原則一律不可使用。
INSERT INTO role_permissions (role_id, permission, granted) VALUES
('1116738865055682722', 'dashboard.view', 1),
('1116738865055682722', 'staff.view', 1),
('1116738865055682722', 'contributions.view', 1),
('1116738865055682722', 'polls.view', 1),
('1116738865055682722', 'suggestions.view', 1),
('1116738865055682722', 'forum.view', 1)
ON CONFLICT(role_id, permission) DO UPDATE SET granted=excluded.granted;

-- 保留一般工作人員原本可提交建議／建立投票的產品行為，
-- 將既有寫入能力補成明確權限；INSERT OR IGNORE 不覆蓋已設定的拒絕。
INSERT OR IGNORE INTO role_permissions (role_id, permission, granted) VALUES
('1558431419405959289', 'polls.create', 1),
('1063490366222893066', 'polls.create', 1),
('1133269378310361168', 'polls.create', 1),
('1159793180615643156', 'polls.create', 1),
('1514640635703984278', 'polls.create', 1),
('1558431419405959289', 'suggestions.create', 1),
('1514640635703984278', 'suggestions.create', 1);
