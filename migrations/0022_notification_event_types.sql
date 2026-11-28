-- Expand the personal notification inbox to cover announcements and calendar activity.
-- Rebuild forward-only because SQLite cannot alter CHECK constraints in place.
CREATE TABLE staff_notifications_new (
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
INSERT INTO staff_notifications_new(id,recipient_discord_id,type,title,body,target_tab,entity_id,actor_discord_id,created_at,read_at)
SELECT id,recipient_discord_id,type,title,body,target_tab,entity_id,actor_discord_id,created_at,read_at
FROM staff_notifications;
DROP TABLE staff_notifications;
ALTER TABLE staff_notifications_new RENAME TO staff_notifications;
CREATE INDEX idx_staff_notifications_recipient_unread
  ON staff_notifications(recipient_discord_id,read_at,id DESC);
