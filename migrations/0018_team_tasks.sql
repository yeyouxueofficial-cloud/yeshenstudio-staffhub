-- v0.4.89：團隊共同任務及獨立權限。
CREATE TABLE IF NOT EXISTS team_tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  assignee_discord_id TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','completed')),
  due_date TEXT,
  created_by_discord_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_team_tasks_status_due ON team_tasks(status,due_date,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_team_tasks_assignee_status ON team_tasks(assignee_discord_id,status,updated_at DESC);

-- 所有已配置工作人員均可查看；建立及管理權限按職級預設。
-- INSERT OR IGNORE 不覆蓋管理員過往明確設定的拒絕。
INSERT OR IGNORE INTO role_permissions(role_id,permission,granted) VALUES
('1132601307006517360','tasks.view',1),
('1559400878317519184','tasks.view',1),
('1558431419405959289','tasks.view',1),
('1063490366222893066','tasks.view',1),
('1133269378310361168','tasks.view',1),
('1159793180615643156','tasks.view',1),
('1116738865055682722','tasks.view',1),
('1132601307006517360','tasks.create',1),
('1559400878317519184','tasks.create',1),
('1558431419405959289','tasks.create',1),
('1063490366222893066','tasks.create',1),
('1133269378310361168','tasks.create',1),
('1132601307006517360','tasks.manage',1),
('1559400878317519184','tasks.manage',1),
('1558431419405959289','tasks.manage',1),
('1063490366222893066','tasks.manage',1);
