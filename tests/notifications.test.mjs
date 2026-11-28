import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const migration = fs.readFileSync("migrations/0021_personal_notifications.sql", "utf8");
const worker = fs.readFileSync("src/index.js", "utf8");
const app = fs.readFileSync("public/app.js", "utf8");
const html = fs.readFileSync("public/index.html", "utf8");

test("個人通知資料表只保存允許的事件類型並按收件人建立未讀索引", () => {
  assert.match(migration, /recipient_discord_id TEXT NOT NULL REFERENCES staff\\(discord_id\\) ON DELETE CASCADE/);
  assert.match(migration, /CHECK \\(type IN \\('task_assigned','task_status'\\)\\)/);
  assert.match(migration, /idx_staff_notifications_recipient_unread/);
  assert.match(migration, /ON staff_notifications\\(recipient_discord_id,read_at,id DESC\\)/);
});

test("通知 API 嚴格按目前登入者讀寫，不接受指定其他收件人", () => {
  assert.match(worker, /WHERE recipient_discord_id=\\?/);
  assert.match(worker, /WHERE id=\\? AND recipient_discord_id=\\?/);
  assert.match(worker, /UPDATE staff_notifications SET read_at=\\? WHERE recipient_discord_id=\\? AND read_at IS NULL/);
  assert.match(worker, /task_assigned/);
  assert.match(worker, /task_status/);
});

test("通知中心提供未讀狀態、已讀操作及工作任務導向", () => {
  assert.match(app, /function loadNotifications\\(/);
  assert.match(app, /notifications-read-all/);
  assert.match(app, /data-notification-action/);
  assert.match(html, /data-tab="notifications"/);
  assert.match(html, /id="notifications-panel"/);
});
