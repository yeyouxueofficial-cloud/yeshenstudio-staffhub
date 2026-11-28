import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const migration = fs.readFileSync("migrations/0021_personal_notifications.sql", "utf8") + fs.readFileSync("migrations/0022_notification_event_types.sql", "utf8");
const worker = fs.readFileSync("src/index.js", "utf8");
const app = fs.readFileSync("public/app.js", "utf8");
const html = fs.readFileSync("public/index.html", "utf8");

test("個人通知資料表只保存允許的事件類型並按收件人建立未讀索引", () => {
  assert.ok(migration.includes("recipient_discord_id TEXT NOT NULL REFERENCES staff(discord_id) ON DELETE CASCADE"));
  assert.ok(migration.includes("CHECK (type IN ('task_assigned','task_status','announcement_published','calendar_event_created'))"));
  assert.ok(migration.includes("idx_staff_notifications_recipient_unread"));
  assert.ok(migration.includes("ON staff_notifications(recipient_discord_id,read_at,id DESC)"));
});

test("通知 API 嚴格按目前登入者讀寫，不接受指定其他收件人", () => {
  assert.ok(worker.includes("WHERE recipient_discord_id=?"));
  assert.ok(worker.includes("WHERE id=? AND recipient_discord_id=?"));
  assert.ok(worker.includes("UPDATE staff_notifications SET read_at=? WHERE recipient_discord_id=? AND read_at IS NULL"));
  assert.ok(worker.includes("task_assigned"));
  assert.ok(worker.includes("task_status"));
  assert.ok(worker.includes("SELECT COUNT(*) AS count FROM staff_notifications WHERE recipient_discord_id=? AND read_at IS NULL"));
  assert.ok(worker.includes("announcement_published"));
  assert.ok(worker.includes("calendar_event_created"));
  assert.ok(worker.includes("p.permission='tasks.view' AND p.granted=1"));
  assert.ok(worker.includes("p.permission='announcements.view' AND p.granted=1"));
  assert.ok(worker.includes("p.permission='calendar.view' AND p.granted=1"));
  assert.ok(worker.includes("json_valid(st.role_ids_json)"), "recipient filtering must fail closed for malformed role JSON");
});

test("通知中心提供未讀狀態、已讀操作及工作任務導向", () => {
  assert.ok(app.includes("function loadNotifications()"));
  assert.ok(app.includes("notifications-read-all"));
  assert.ok(app.includes("data-notification-action"));
  assert.ok(app.includes("window.formatUtc8DateTime(item.created_at)"), "notification timestamps must display in UTC+8");
  assert.ok(app.includes("window.setInterval") && app.includes("}, 60000)"), "notification badge must refresh automatically while the page is open");
  assert.ok(app.includes('async function loadNotifications() {\n  startNotificationRefresh();'), "background polling starts only after an authenticated notification request");
  assert.ok(html.includes('data-tab="notifications"'));
  assert.ok(html.includes('id="notifications-panel"'));
  assert.ok(app.includes("function bindGlobalSearchEvents()"));
  assert.ok(app.includes("event.key.toLowerCase() === \"k\""));
  assert.ok(app.includes("/api/search?q="));
  assert.ok(worker.includes('url.pathname === "/api/search"'));
  assert.ok(worker.includes('hasPermission(permissions,"announcements.view")'));
  assert.ok(worker.includes('hasPermission(permissions,"calendar.view")'));
});
