-- Milestone 0.5.0: per-user notification inbox.
-- Notifications are private to their recipient and do not grant any workspace permissions.
CREATE TABLE IF NOT EXISTS staff_notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  recipient_discord_id TEXT NOT NULL REFERENCES staff(discord_id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('task_assigned','task_status','announcement_published','calendar_event_created')),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  body TEXT NOT NULL DEFAULT '' CHECK (length(body) <= 500),
  target_tab TEXT NOT NULL DEFAULT 'tasks' CHECK (target_tab IN ('tasks','announcements','calendar')),
  entity_id INTEGER,
  actor_discord_id TEXT,
  created_at TEXT NOT NULL,
  read_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_staff_notifications_recipient_unread
  ON staff_notifications(recipient_discord_id,read_at,id DESC);
