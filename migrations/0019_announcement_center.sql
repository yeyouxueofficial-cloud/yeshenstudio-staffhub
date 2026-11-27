-- v0.5.90：公告中心及個人已讀狀態。
CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  is_pinned INTEGER NOT NULL DEFAULT 0 CHECK (is_pinned IN (0,1)),
  expires_at TEXT,
  created_by_discord_id TEXT NOT NULL,
  updated_by_discord_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  published_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_announcements_status_pin_date
  ON announcements(status,is_pinned DESC,published_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS idx_announcements_expiry
  ON announcements(status,expires_at);
CREATE TABLE IF NOT EXISTS announcement_reads (
  announcement_id INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  discord_id TEXT NOT NULL,
  read_at TEXT NOT NULL,
  PRIMARY KEY (announcement_id,discord_id)
);
CREATE INDEX IF NOT EXISTS idx_announcement_reads_user
  ON announcement_reads(discord_id,read_at DESC);

-- 所有現有工作人員可閱讀公告；建立及管理權限只授予原有任務管理層級。
INSERT OR IGNORE INTO role_permissions(role_id,permission,granted) VALUES
('1132601307006517360','announcements.view',1),
('1559400878317519184','announcements.view',1),
('1558431419405959289','announcements.view',1),
('1063490366222893066','announcements.view',1),
('1133269378310361168','announcements.view',1),
('1159793180615643156','announcements.view',1),
('1116738865055682722','announcements.view',1),
('1132601307006517360','announcements.create',1),
('1559400878317519184','announcements.create',1),
('1558431419405959289','announcements.create',1),
('1063490366222893066','announcements.create',1),
('1133269378310361168','announcements.create',1),
('1132601307006517360','announcements.manage',1),
('1559400878317519184','announcements.manage',1),
('1558431419405959289','announcements.manage',1),
('1063490366222893066','announcements.manage',1);
