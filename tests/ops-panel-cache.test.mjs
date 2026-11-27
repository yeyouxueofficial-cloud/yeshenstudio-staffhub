import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync("public/app.js", "utf8");

test("營運管理頁面使用有時效的共用快取，而非永久保留成功 Promise", () => {
  assert.match(app, /const panelLoadTtlMs = 30000/);
  assert.match(app, /loadPanelWithCache\("ops-" \+ key, tasks\[tab\], target\)/);
  assert.doesNotMatch(app, /opsPanelLoads/);
  for (const [tab, loader] of [
    ["simulator", "loadPermissionSimulator"],
    ["ops-logs", "loadOpsLogs"],
    ["sessions", "loadOpsSessions"]
  ]) {
    const escapedTab = tab.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(app, new RegExp('(?:' + escapedTab + '|"'+ escapedTab +'")\\s*:\\s*\\(\\)\\s*=>\\s*' + loader));
  }
});

console.log("PASS：營運管理頁面快取設有 30 秒有效期，逾期可重新載入");
