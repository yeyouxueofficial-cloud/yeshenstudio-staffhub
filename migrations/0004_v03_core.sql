-- v0.3 核心資料庫更新

-- 貢獻紀錄：支援修改、退回及作廢
ALTER TABLE contributions ADD COLUMN status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE contributions ADD COLUMN updated_at TEXT;
ALTER TABLE contributions ADD COLUMN updated_by TEXT;
ALTER TABLE contributions ADD COLUMN returned_at TEXT;
ALTER TABLE contributions ADD COLUMN returned_by TEXT;
ALTER TABLE contributions ADD COLUMN return_reason TEXT;

-- 貢獻審核：同意及異議分開保存
CREATE TABLE IF NOT EXISTS contribution_reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contribution_id INTEGER NOT NULL,
  reviewer_discord_id TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('agree', 'object')),
  reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (contribution_id) REFERENCES contributions(id)
);

CREATE INDEX IF NOT EXISTS idx_contribution_reviews_contribution
ON contribution_reviews(contribution_id, created_at);

-- 貢獻修改歷史
CREATE TABLE IF NOT EXISTS contribution_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contribution_id INTEGER NOT NULL,
  actor_discord_id TEXT NOT NULL,
  old_value TEXT NOT NULL,
  new_value TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_contribution_history_contribution
ON contribution_history(contribution_id, created_at);

-- 工作人員名冊同步標記
ALTER TABLE staff ADD COLUMN sync_seen_at INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS staff_sync_state (
  id TEXT PRIMARY KEY,
  cursor TEXT,
  run_started_at INTEGER,
  last_sync_at INTEGER,
  status TEXT NOT NULL DEFAULT 'idle',
  members_processed INTEGER NOT NULL DEFAULT 0
);

INSERT OR IGNORE INTO staff_sync_state (id, status)
VALUES ('guild', 'idle');

-- 建議及投票採用軟刪除，保留歷史及稽核資料
ALTER TABLE suggestions ADD COLUMN is_deleted INTEGER NOT NULL DEFAULT 0;
ALTER TABLE suggestions ADD COLUMN deleted_at TEXT;
ALTER TABLE suggestions ADD COLUMN deleted_by TEXT;

ALTER TABLE polls ADD COLUMN is_deleted INTEGER NOT NULL DEFAULT 0;
ALTER TABLE polls ADD COLUMN deleted_at TEXT;
ALTER TABLE polls ADD COLUMN deleted_by TEXT;

CREATE INDEX IF NOT EXISTS idx_suggestions_visible
ON suggestions(is_deleted, created_at);

CREATE INDEX IF NOT EXISTS idx_polls_visible
ON polls(is_deleted, created_at);

-- v0.3 權限更新
-- 先重設六種工作人員身分組的貢獻權限，再按規格授權
UPDATE role_permissions
SET granted = 0
WHERE role_id IN (
  '1132601307006517360',
  '1559400878317519184',
  '1558431419405959289',
  '1063490366222893066',
  '1133269378310361168',
  '1159793180615643156'
)
AND permission IN (
  'contributions.view',
  'contributions.create',
  'contributions.edit',
  'contributions.delete',
  'contributions.review',
  'contributions.return',
  'suggestions.delete',
  'polls.delete'
);

-- 營運方：貢獻紀錄完整權限，並可刪除建議及投票
INSERT INTO role_permissions (role_id, permission, granted) VALUES
('1132601307006517360', 'contributions.view', 1),
('1132601307006517360', 'contributions.create', 1),
('1132601307006517360', 'contributions.edit', 1),
('1132601307006517360', 'contributions.delete', 1),
('1132601307006517360', 'contributions.review', 1),
('1132601307006517360', 'contributions.return', 1),
('1132601307006517360', 'suggestions.delete', 1),
('1132601307006517360', 'polls.delete', 1)
ON CONFLICT(role_id, permission) DO UPDATE SET granted = excluded.granted;

-- 理事會：保留管理及修改，沒有刪除權
INSERT INTO role_permissions (role_id, permission, granted) VALUES
('1559400878317519184', 'contributions.view', 1),
('1559400878317519184', 'contributions.create', 1),
('1559400878317519184', 'contributions.edit', 1),
('1559400878317519184', 'contributions.delete', 0),
('1559400878317519184', 'contributions.review', 0),
('1559400878317519184', 'contributions.return', 0)
ON CONFLICT(role_id, permission) DO UPDATE SET granted = excluded.granted;

-- 監督員：審核（同意／異議）及退回
INSERT INTO role_permissions (role_id, permission, granted) VALUES
('1558431419405959289', 'contributions.view', 1),
('1558431419405959289', 'contributions.create', 0),
('1558431419405959289', 'contributions.review', 1),
('1558431419405959289', 'contributions.return', 1)
ON CONFLICT(role_id, permission) DO UPDATE SET granted = excluded.granted;

-- 管理員：查看及新增，不再具有管理、修改、刪除權
INSERT INTO role_permissions (role_id, permission, granted) VALUES
('1063490366222893066', 'contributions.view', 1),
('1063490366222893066', 'contributions.create', 1),
('1063490366222893066', 'contributions.edit', 0),
('1063490366222893066', 'contributions.delete', 0),
('1063490366222893066', 'contributions.review', 0),
('1063490366222893066', 'contributions.return', 0)
ON CONFLICT(role_id, permission) DO UPDATE SET granted = excluded.granted;

-- 版主：查看及新增
INSERT INTO role_permissions (role_id, permission, granted) VALUES
('1133269378310361168', 'contributions.view', 1),
('1133269378310361168', 'contributions.create', 1),
('1133269378310361168', 'contributions.edit', 0),
('1133269378310361168', 'contributions.delete', 0),
('1133269378310361168', 'contributions.review', 0),
('1133269378310361168', 'contributions.return', 0)
ON CONFLICT(role_id, permission) DO UPDATE SET granted = excluded.granted;

-- 糾察：只有查看，沒有新增權
INSERT INTO role_permissions (role_id, permission, granted) VALUES
('1159793180615643156', 'contributions.view', 1),
('1159793180615643156', 'contributions.create', 0),
('1159793180615643156', 'contributions.edit', 0),
('1159793180615643156', 'contributions.delete', 0),
('1159793180615643156', 'contributions.review', 0),
('1159793180615643156', 'contributions.return', 0)
ON CONFLICT(role_id, permission) DO UPDATE SET granted = excluded.granted;

-- v0.3：正式移除已取消的貢獻管理權
DELETE FROM role_permissions
WHERE permission = 'contributions.manage';
