-- v0.4.47：伺服器分析獨立查看權限及每日歷史快照。
-- INSERT OR IGNORE 保留管理員曾明確設定的拒絕，不覆蓋既有權限決定。
INSERT OR IGNORE INTO role_permissions (role_id, permission, granted) VALUES
('1132601307006517360', 'guild.analytics.view', 1),
('1559400878317519184', 'guild.analytics.view', 1),
('1558431419405959289', 'guild.analytics.view', 1),
('1063490366222893066', 'guild.analytics.view', 1),
('1133269378310361168', 'guild.analytics.view', 1),
('1159793180615643156', 'guild.analytics.view', 1),
('1116738865055682722', 'guild.analytics.view', 1);

CREATE TABLE IF NOT EXISTS guild_analytics_snapshots (
  snapshot_date TEXT PRIMARY KEY,
  member_count INTEGER,
  online_count INTEGER,
  boost_count INTEGER NOT NULL DEFAULT 0,
  boost_tier INTEGER NOT NULL DEFAULT 0,
  staff_count INTEGER NOT NULL DEFAULT 0,
  role_count INTEGER NOT NULL DEFAULT 0,
  channel_count INTEGER NOT NULL DEFAULT 0,
  channel_counts_json TEXT NOT NULL DEFAULT '{}',
  recorded_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_guild_analytics_snapshots_date ON guild_analytics_snapshots(snapshot_date DESC);