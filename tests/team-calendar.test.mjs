import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("public/app.js","utf8");
const client = readFileSync("public/calendar.js","utf8");
const html = readFileSync("public/index.html","utf8");
const worker = readFileSync("src/index.js","utf8");
const migration = readFileSync("migrations/0020_team_calendar.sql","utf8");

test("團隊行事曆已加入導覽、分頁載入及三語介面",()=>{
  assert.match(html,/data-tab="calendar"[^>]*data-permission="calendar\.view"/);
  assert.match(html,/id="calendar-panel"/);
  assert.match(html,/id="calendar-grid"/);
  assert.match(html,/id="calendar-event-form"/);
  assert.match(app,/calendar: "calendar\.view"/);
  assert.match(app,/calendar: \["calendar", \(\) => window\.teamCalendar\?\.load\(\)/);
  assert.match(app,/initTeamCalendar/);
  for(const key of ["團隊行事曆","會議","活動","期限","參加","不參加","全日項目"]) assert.ok(app.includes('"'+key+'"'));
  assert.match(client,/new Intl\.DateTimeFormat/);
  assert.match(client,/data-calendar-date/);
  assert.match(client,/key === "PageUp"/);
  assert.match(client,/event\.shiftKey \? 12 : 1/);
  assert.match(client,/aria-current/);
  assert.match(client,/tabindex/);
  assert.match(client,/TeamCalendarIcs/);
  assert.match(client,/URL\.revokeObjectURL/);
  assert.match(html,/calendar-export\.js\?v=/);
  assert.match(html,/id="calendar-export"/);
  assert.match(client,/filter === "all" && item\.event_date !== selectedDate/);
  assert.match(client,/filter === "upcoming" && item\.event_date < now/);
  assert.match(client,/filter === "past" && item\.event_date >= now/);
  assert.match(client,/b\.event_date\.localeCompare\(a\.event_date\)/);
  assert.match(client,/t\("日期"\)/);
});

test("行事曆 API 具備查看、建立、管理及個人出席回覆權限",()=>{
  for(const permission of ["calendar.view","calendar.create","calendar.manage"]) assert.ok(worker.includes(permission));
  for(const action of ["calendar_event_created","calendar_event_edited","calendar_event_deleted","calendar_rsvp_updated"]) assert.ok(worker.includes(action));
  assert.match(worker,/calendar_rsvps/);
  assert.match(worker,/isValidDateOnly\(eventDate\)/);
  assert.match(worker,/endTime <= startTime/);
  assert.match(worker,/parsed\.protocol/);
});

test("行事曆遷移具備索引、回覆級聯及不覆蓋既有拒絕的預設權限",()=>{
  assert.match(migration,/CREATE TABLE IF NOT EXISTS calendar_events/);
  assert.match(migration,/CREATE TABLE IF NOT EXISTS calendar_rsvps/);
  assert.match(migration,/ON DELETE CASCADE/);
  assert.match(migration,/idx_calendar_events_date_time/);
  assert.match(migration,/idx_calendar_rsvps_status/);
  assert.match(migration,/INSERT OR IGNORE INTO role_permissions/);
  for(const permission of ["calendar.view","calendar.create","calendar.manage"]) assert.ok(migration.includes(permission));
});

test("手機版行事曆版面有響應式樣式",()=>{
  const css=readFileSync("public/style.css","utf8");
  assert.match(css,/\.calendar-grid\{display:grid;grid-template-columns:repeat\(7/);
  assert.match(css,/@media\(max-width:700px\)/);
  assert.match(css,/\.calendar-event-card/);
});
