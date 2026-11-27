import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("public/app.js", "utf8");
const html = readFileSync("public/index.html", "utf8");
const css = readFileSync("public/style.css", "utf8");
const worker = readFileSync("src/index.js", "utf8");
const migration = readFileSync("migrations/0019_announcement_center.sql", "utf8");

test("公告中心有獨立導覽、建立表單、草稿及發布操作", () => {
  assert.ok(html.includes('data-tab="announcements"'));
  assert.ok(html.includes('id="announcements-panel"'));
  assert.match(html, /<details id="announcement-create-card"[^>]*class="[^"]*form-disclosure/);
  assert.ok(html.includes("<summary>發布新公告</summary>"));
  assert.ok(html.includes('data-announcement-submit="draft"'));
  assert.ok(html.includes('data-announcement-submit="publish"'));
  assert.match(app, /event\.submitter\?\.dataset\.announcementSubmit !== "draft"/);
  assert.match(app, /JSON\.stringify\(\{title,body,expiresAt,publish\}\)/);
  assert.match(app, /公告草稿已儲存。/);
  assert.match(css, /announcement-create-actions/);
});

test("公告 API 分離查看、建立及管理權限，並保留原子審計", () => {
  assert.match(worker, /url\.pathname === "\/api\/announcements"/);
  assert.match(worker, /announcements\.view/);
  assert.match(worker, /announcements\.create/);
  assert.match(worker, /announcements\.manage/);
  assert.match(worker, /announcement_created/);
  assert.match(worker, /announcement_published/);
  assert.match(worker, /announcement_archived/);
  assert.match(worker, /announcement_pinned/);
  assert.match(worker, /runAtomic\(env,\[/);
});

test("公告到期日當天仍可閱讀，並拒絕無效日曆日期", () => {
  assert.match(worker, /expires_at IS NULL OR expires_at>=\?/);
  assert.match(worker, /nowISO\(\)\.slice\(0,10\)/);
  assert.match(worker, /const isValidDateOnly = value =>/);
  assert.match(worker, /toISOString\(\)\.slice\(0,10\) === value/);
});

test("公告及個人已讀紀錄具備索引、級聯清理及分層預設權限", () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS announcements/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS announcement_reads/);
  assert.match(migration, /ON DELETE CASCADE/);
  assert.match(migration, /idx_announcements_status_pin_date/);
  assert.match(migration, /idx_announcement_reads_user/);
  assert.match(migration, /INSERT OR IGNORE INTO role_permissions/);
  assert.match(migration, /announcements\.view/);
  assert.match(migration, /announcements\.create/);
  assert.match(migration, /announcements\.manage/);
});
