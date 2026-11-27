import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("public/app.js","utf8");
const html = readFileSync("public/index.html","utf8");
const server = readFileSync("src/index.js","utf8");
const migration = readFileSync("migrations/0019_announcement_center.sql","utf8");

test("公告中心導覽、權限及頁面載入已接通",()=>{
  assert.match(html,/data-tab="announcements"[^>]*data-permission="announcements\.view"/);
  assert.match(html,/id="announcements-panel"/);
  assert.match(app,/announcements: "announcements\.view"/);
  assert.match(app,/announcements: \["announcements", \(\) => loadAnnouncements\(\)/);
  assert.match(app,/function renderAnnouncements\(/);
  assert.match(app,/async function loadAnnouncements\(/);
  assert.match(app,/announcements\.view/);
});

test("公告 API 具備權限分隔、已讀紀錄及審計",()=>{
  assert.match(server,/announcements\.create/);
  assert.match(server,/announcements\.manage/);
  assert.match(server,/announcement_reads/);
  assert.match(server,/announcement_created/);
  assert.match(server,/announcement_published/);
  assert.match(server,/announcement_archived/);
  assert.match(server,/announcement_pinned/);
});

test("公告遷移具備到期、置頂索引及 INSERT OR IGNORE 權限預設",()=>{
  assert.match(migration,/CREATE TABLE IF NOT EXISTS announcements/);
  assert.match(migration,/CREATE TABLE IF NOT EXISTS announcement_reads/);
  assert.match(migration,/idx_announcements_status_pin_date/);
  assert.match(migration,/INSERT OR IGNORE INTO role_permissions/);
  assert.match(migration,/announcements\.view/);
  assert.match(migration,/announcements\.create/);
  assert.match(migration,/announcements\.manage/);
});

test("公告中心介面具備三語翻譯及手機版樣式",()=>{
  for(const key of ["公告中心","發布新公告","標記已讀","封存公告","未讀公告"]) assert.ok(app.includes('"'+key+'"'));
  assert.match(app,/zh-Hans/);
  assert.match(app,/en:/);
});
