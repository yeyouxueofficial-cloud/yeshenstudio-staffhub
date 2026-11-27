import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const worker = fs.readFileSync("src/index.js", "utf8");
const app = fs.readFileSync("public/app.js", "utf8");
const html = fs.readFileSync("public/index.html", "utf8");
const migration = fs.readFileSync("migrations/0017_v0547_guild_analytics.sql", "utf8");

test("伺服器分析使用獨立查看權限，並在總覽置於工作人員列表之前", () => {
  assert.match(worker, /url\.pathname === "\/api\/guild-analytics"/);
  assert.match(worker, /hasPermission\(permissions, "guild\.analytics\.view"\)/);
  assert.match(app, /can\("guild\.analytics\.view"\)/);
  assert.match(app, /"guild\.analytics\.view":"查看伺服器分析"/);
  const overview = html.slice(html.indexOf("<h3>總覽</h3>"), html.indexOf("<h3>團隊管理</h3>"));
  assert.ok(overview.indexOf('data-tab="guild-analytics"') < overview.indexOf('data-tab="staff"'));
});

test("分析提供可選 Discord 資源統計及 90 日每日聚合快照", () => {
  assert.match(worker, /guilds\/\$\{guildId\}\/emojis/);
  assert.match(worker, /guilds\/\$\{guildId\}\/stickers/);
  assert.match(worker, /guild_analytics_snapshots/);
  assert.match(worker, /LIMIT 90/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS guild_analytics_snapshots/);
  assert.match(migration, /guild\.analytics\.view/);
});

test("分析頁面有趨勢、頻道分布及工作人員身分組分布", () => {
  assert.match(app, /成員人數趨勢/);
  assert.match(app, /工作人員身分組分布/);
  assert.match(app, /guild-analytics-history-list/);
  assert.match(app, /已配置身分組工作人員/);
  assert.match(app, /data-locale-protect/);
  assert.match(app, /api\('\/api\/guild-analytics/);
});
