import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync("src/index.js", "utf8");
const app = readFileSync("public/app.js", "utf8");
const html = readFileSync("public/index.html", "utf8");
const privacyHtml = readFileSync("public/privacy.html", "utf8");
const privacyJs = readFileSync("public/privacy.js", "utf8");
const css = readFileSync("public/style.css", "utf8");

test("工作總覽成為登入後預設頁，並與私隱頁導覽同步", () => {
  assert.match(html, /data-tab="workspace-home"[^>]*data-title="工作總覽"/);
  assert.match(html, /id="workspace-home-panel"/);
  assert.match(html, /id="workspace-task-items"/);
  assert.match(html, /id="workspace-announcement-items"/);
  assert.match(html, /id="workspace-calendar-items"/);
  assert.match(privacyHtml, /data-privacy-tab="workspace-home"[^>]*data-tab="workspace-home"/);
  assert.match(app, /"workspace-home"/);
  assert.match(app, /return "workspace-home";/);
  assert.match(app, /\$\("#workspace-home-panel"\)\.hidden = tab !== "workspace-home"/);
  assert.match(privacyJs, /"工作總覽"/);
});

test("前端總覽提供強制刷新、即時摘要、篩選跳轉及安全文字輸出", () => {
  assert.match(app, /api\("\/api\/workspace\/overview"\)/);
  assert.match(app, /loadWorkspaceOverview\(\{force:true\}\)/);
  assert.match(app, /workspaceOverviewLoadedAt/);
  assert.match(app, /escapeHtml\(item\.title\)/);
  assert.match(app, /teamTasksFilter = "mine"/);
  assert.match(app, /announcementsFilter = "unread"/);
  assert.match(app, /calendar-filter/);
  assert.match(html, /role="status" aria-live="polite"/);
  assert.match(app, /function formatWorkspaceSyncTime/);
  assert.match(app, /if \(workspaceOverviewData\) renderWorkspaceOverview\(\)/);
});

test("工作總覽 API 只讀取已授權資料，查詢以登入者為範圍並合併成單次 D1 batch", () => {
  const start = worker.indexOf('// 個人工作總覽：');
  const end = worker.indexOf('// 伺服器分析：由獨立的 guild.analytics.view', start);
  assert.ok(start >= 0 && end > start, "overview route must be placed in the authenticated API router");
  const route = worker.slice(start, end);
  for (const permission of ["tasks.view","announcements.view","calendar.view"]) {
    assert.ok(route.includes('hasPermission(permissions, "' + permission + '")'), permission + " must be checked server-side");
  }
  assert.match(route, /assignee_discord_id=\? OR created_by_discord_id=\?/);
  assert.match(route, /r\.discord_id=\?/);
  assert.match(route, /a\.expires_at>=\?/);
  assert.match(route, /event_date>=\? AND event_date<=\?/);
  assert.match(route, /env\.DB\.batch\(statements\)/);
  assert.match(route, /"private, no-store"/);
  assert.match(route, /visible: visible\.tasks/);
  assert.match(route, /visible: visible\.announcements/);
  assert.match(route, /visible: visible\.calendar/);
  assert.match(worker, /"\/dashboard\/workspace-home"/);
});

test("工作總覽的手機版樣式、空狀態及私隱說明均已加入", () => {
  assert.match(css, /\.workspace-overview-metrics/);
  assert.match(css, /\.workspace-overview-grid/);
  assert.match(css, /@media\(max-width:600px\)/);
  assert.match(app, /目前沒有待辦任務。/);
  assert.match(privacyHtml, /不額外建立個人活動檔案或收集新的資料/);
});
