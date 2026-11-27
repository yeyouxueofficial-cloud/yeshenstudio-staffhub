import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../public/style.css", import.meta.url), "utf8");
const worker = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
const migration = readFileSync(new URL("../migrations/0018_team_tasks.sql", import.meta.url), "utf8");

test("更新狀態文案會按介面語言翻譯", () => {
  assert.match(app, /正在更新最新紀錄/);
  assert.match(app, /Updating latest records/);
  assert.match(app, /正在更新日誌/);
  assert.match(app, /Updating system logs/);
  assert.match(app, /translateUiText\("正在更新日誌…"\)/);
});

test("權限管理提供分類說明、搜尋、開放篩選及未保存變更保護", () => {
  for (const id of ["permissions-search","permissions-enabled-only","permissions-summary"]) assert.ok(html.includes(`id="${id}"`));
  assert.match(app, /permissionDraftDirty/);
  assert.match(app, /目前有未保存的變更/);
  assert.match(app, /PERMISSION_GROUP_DESCRIPTIONS/);
  assert.match(css, /permission-manager-group-head/);
  assert.match(css, /role=switch/);
  assert.match(app, /permissions\.manage/);
});

test("團隊任務具備獨立權限、負責人限制及審計紀錄", () => {
  assert.ok(html.includes('data-tab="tasks"'));
  assert.ok(html.includes('id="tasks-panel"'));
  assert.match(app, /function loadTeamTasks/);
  assert.match(app, /data-task-action="status"/);
  assert.match(worker, /url\.pathname === "\/api\/tasks"/);
  assert.match(worker, /tasks\.view/);
  assert.match(worker, /tasks\.create/);
  assert.match(worker, /tasks\.manage/);
  assert.match(worker, /team_task_status_updated/);
  assert.match(worker, /team_task_created/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS team_tasks/);
  assert.match(migration, /INSERT OR IGNORE INTO role_permissions/);
});
