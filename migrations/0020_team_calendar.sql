-- v0.5.92：團隊行事曆、活動資料及個人出席回覆。
CREATE TABLE IF NOT EXISTS calendar_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  event_date TEXT NOT NULL,
  start_time TEXT,
  end_time TEXT,
  all_day INTEGER NOT NULL DEFAULT 0 CHECK (all_day IN (0,1)),
  category TEXT NOT NULL DEFAULT 'other' CHECK (category IN ('meeting','event','deadline','other')),
  location TEXT,
  event_url TEXT,
  created_by_discord_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_calendar_events_date_time
  ON calendar_events(event_date,start_time,id);
CREATE TABLE IF NOT EXISTS calendar_rsvps (
  event_id INTEGER NOT NULL REFERENCES calendar_events(id) ON DELETE CASCADE,
  discord_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('attending','maybe','declined')),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (event_id,discord_id)
);
CREATE INDEX IF NOT EXISTS idx_calendar_rsvps_status
  ON calendar_rsvps(event_id,status);
-- 所有已配置工作人員可查看及回覆；建立、管理權限沿用團隊任務的職級範圍。
INSERT OR IGNORE INTO role_permissions(role_id,permission,granted) VALUES
('1132601307006517360','calendar.view',1),
('1559400878317519184','calendar.view',1),
('1558431419405959289','calendar.view',1),
('1063490366222893066','calendar.view',1),
('1133269378310361168','calendar.view',1),
('1159793180615643156','calendar.view',1),
('1116738865055682722','calendar.view',1),
('1132601307006517360','calendar.create',1),
('1559400878317519184','calendar.create',1),
('1558431419405959289','calendar.create',1),
('1063490366222893066','calendar.create',1),
('1133269378310361168','calendar.create',1),
('1132601307006517360','calendar.manage',1),
('1559400878317519184','calendar.manage',1),
('1558431419405959289','calendar.manage',1),
('1063490366222893066','calendar.manage',1);
