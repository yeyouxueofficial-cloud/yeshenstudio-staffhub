PRAGMA foreign_keys = ON;

-- 六級職位權限
CREATE TABLE IF NOT EXISTS role_permissions (
  role_id TEXT NOT NULL,
  permission TEXT NOT NULL,
  granted INTEGER NOT NULL DEFAULT 1 CHECK (granted IN (0, 1)),
  PRIMARY KEY (role_id, permission)
);

-- 人事變動歷史
CREATE TABLE IF NOT EXISTS staff_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  staff_discord_id TEXT NOT NULL,
  action TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT,
  actor_discord_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- 投票
CREATE TABLE IF NOT EXISTS polls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'open', 'closed', 'cancelled')),
  created_by TEXT NOT NULL,
  starts_at TEXT,
  ends_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 投票選項
CREATE TABLE IF NOT EXISTS poll_options (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  poll_id INTEGER NOT NULL,
  option_text TEXT NOT NULL,
  UNIQUE (poll_id, id),
  FOREIGN KEY (poll_id) REFERENCES polls(id) ON DELETE CASCADE
);

-- 投票紀錄
CREATE TABLE IF NOT EXISTS votes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  poll_id INTEGER NOT NULL,
  option_id INTEGER NOT NULL,
  voter_discord_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (poll_id, voter_discord_id),
  FOREIGN KEY (poll_id, option_id)
    REFERENCES poll_options(poll_id, id) ON DELETE CASCADE
);

-- 建議
CREATE TABLE IF NOT EXISTS suggestions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'revision_requested')),
  submitted_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 建議審批歷史
CREATE TABLE IF NOT EXISTS suggestion_reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  suggestion_id INTEGER NOT NULL,
  reviewer_discord_id TEXT NOT NULL,
  decision TEXT NOT NULL
    CHECK (decision IN ('approved', 'rejected', 'revision_requested')),
  comment TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (suggestion_id) REFERENCES suggestions(id) ON DELETE CASCADE
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_staff_history_staff
ON staff_history(staff_discord_id);

CREATE INDEX IF NOT EXISTS idx_polls_status
ON polls(status);

CREATE INDEX IF NOT EXISTS idx_votes_poll
ON votes(poll_id);

CREATE INDEX IF NOT EXISTS idx_suggestions_status
ON suggestions(status);

CREATE INDEX IF NOT EXISTS idx_suggestions_submitter
ON suggestions(submitted_by);

CREATE INDEX IF NOT EXISTS idx_reviews_suggestion
ON suggestion_reviews(suggestion_id);

-- 營運方：完整權限
INSERT OR IGNORE INTO role_permissions (role_id, permission) VALUES
('1132601307006517360', 'dashboard.view'),
('1132601307006517360', 'staff.view'),
('1132601307006517360', 'staff.manage'),
('1132601307006517360', 'staff.update_basic'),
('1132601307006517360', 'contributions.view'),
('1132601307006517360', 'contributions.create'),
('1132601307006517360', 'contributions.manage'),
('1132601307006517360', 'contributions.review'),
('1132601307006517360', 'polls.view'),
('1132601307006517360', 'polls.create'),
('1132601307006517360', 'polls.manage'),
('1132601307006517360', 'polls.vote'),
('1132601307006517360', 'suggestions.view'),
('1132601307006517360', 'suggestions.create'),
('1132601307006517360', 'suggestions.review'),
('1132601307006517360', 'suggestions.audit'),
('1132601307006517360', 'audit.view'),
('1132601307006517360', 'permissions.manage');

-- 理事會：管理及審批
INSERT OR IGNORE INTO role_permissions (role_id, permission) VALUES
('1559400878317519184', 'dashboard.view'),
('1559400878317519184', 'staff.view'),
('1559400878317519184', 'staff.manage'),
('1559400878317519184', 'staff.update_basic'),
('1559400878317519184', 'contributions.view'),
('1559400878317519184', 'contributions.create'),
('1559400878317519184', 'contributions.manage'),
('1559400878317519184', 'polls.view'),
('1559400878317519184', 'polls.create'),
('1559400878317519184', 'polls.manage'),
('1559400878317519184', 'polls.vote'),
('1559400878317519184', 'suggestions.view'),
('1559400878317519184', 'suggestions.create'),
('1559400878317519184', 'suggestions.review'),
('1559400878317519184', 'audit.view');

-- 監督員：審查及監督
INSERT OR IGNORE INTO role_permissions (role_id, permission) VALUES
('1558431419405959289', 'dashboard.view'),
('1558431419405959289', 'staff.view'),
('1558431419405959289', 'contributions.view'),
('1558431419405959289', 'contributions.review'),
('1558431419405959289', 'polls.view'),
('1558431419405959289', 'suggestions.view'),
('1558431419405959289', 'suggestions.audit'),
('1558431419405959289', 'audit.view');

-- 管理員：日常管理
INSERT OR IGNORE INTO role_permissions (role_id, permission) VALUES
('1063490366222893066', 'dashboard.view'),
('1063490366222893066', 'staff.view'),
('1063490366222893066', 'staff.manage'),
('1063490366222893066', 'staff.update_basic'),
('1063490366222893066', 'contributions.view'),
('1063490366222893066', 'contributions.create'),
('1063490366222893066', 'contributions.manage'),
('1063490366222893066', 'polls.view'),
('1063490366222893066', 'polls.vote'),
('1063490366222893066', 'suggestions.view'),
('1063490366222893066', 'suggestions.create');

-- 版主：基本管理
INSERT OR IGNORE INTO role_permissions (role_id, permission) VALUES
('1133269378310361168', 'dashboard.view'),
('1133269378310361168', 'staff.view'),
('1133269378310361168', 'staff.update_basic'),
('1133269378310361168', 'contributions.view'),
('1133269378310361168', 'contributions.create'),
('1133269378310361168', 'polls.view'),
('1133269378310361168', 'polls.vote'),
('1133269378310361168', 'suggestions.view'),
('1133269378310361168', 'suggestions.create');

-- 糾察：記錄及報告
INSERT OR IGNORE INTO role_permissions (role_id, permission) VALUES
('1159793180615643156', 'dashboard.view'),
('1159793180615643156', 'staff.view'),
('1159793180615643156', 'contributions.view'),
('1159793180615643156', 'contributions.create'),
('1159793180615643156', 'polls.view'),
('1159793180615643156', 'polls.vote'),
('1159793180615643156', 'suggestions.create');
