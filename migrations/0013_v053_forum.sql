-- v0.4.3：工作人員交流論壇
CREATE TABLE IF NOT EXISTS forum_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author_discord_id TEXT NOT NULL,
  content TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 2000),
  created_at TEXT NOT NULL,
  updated_at TEXT,
  updated_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_forum_messages_created
ON forum_messages(id DESC);

-- 所有已配置工作人員均可進入及發言；編輯及刪除限本人，營運方可管理所有訊息。
INSERT INTO role_permissions (role_id, permission, granted) VALUES
('1132601307006517360', 'forum.view', 1),
('1132601307006517360', 'forum.create', 1),
('1132601307006517360', 'forum.edit', 1),
('1132601307006517360', 'forum.delete', 1),
('1132601307006517360', 'forum.moderate', 1),
('1559400878317519184', 'forum.view', 1),
('1559400878317519184', 'forum.create', 1),
('1559400878317519184', 'forum.edit', 1),
('1559400878317519184', 'forum.delete', 1),
('1558431419405959289', 'forum.view', 1),
('1558431419405959289', 'forum.create', 1),
('1558431419405959289', 'forum.edit', 1),
('1558431419405959289', 'forum.delete', 1),
('1063490366222893066', 'forum.view', 1),
('1063490366222893066', 'forum.create', 1),
('1063490366222893066', 'forum.edit', 1),
('1063490366222893066', 'forum.delete', 1),
('1133269378310361168', 'forum.view', 1),
('1133269378310361168', 'forum.create', 1),
('1133269378310361168', 'forum.edit', 1),
('1133269378310361168', 'forum.delete', 1),
('1159793180615643156', 'forum.view', 1),
('1159793180615643156', 'forum.create', 1),
('1159793180615643156', 'forum.delete', 1)
ON CONFLICT(role_id, permission) DO UPDATE SET granted=excluded.granted;
