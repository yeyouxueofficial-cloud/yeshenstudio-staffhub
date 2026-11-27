import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync("public/app.js", "utf8");
const start = app.indexOf('$("#staff-sync-button")?.addEventListener("click"');
const end = app.indexOf('$("#save-contribution")?.addEventListener("click"', start);
assert.ok(start >= 0 && end > start, "手動名冊同步事件處理器必須存在");
const handler = app.slice(start, end);

test("手動名冊同步只在整批完成或中斷後刷新名冊", () => {
  const refreshCalls = [...handler.matchAll(/await loadStaff\(\);/g)];
  assert.equal(refreshCalls.length, 2, "成功及錯誤路徑各刷新一次");
  const loopEnd = handler.indexOf('} while (result.sync.status === "running" && pages < 10);');
  assert.ok(loopEnd >= 0, "同步分頁迴圈必須存在");
  const successRefresh = handler.indexOf("await loadStaff();");
  assert.ok(successRefresh > loopEnd, "成功路徑必須在所有同步分頁完成後才刷新");
  assert.ok(handler.indexOf("await loadStaff();", successRefresh + 1) > successRefresh,
    "錯誤路徑的刷新應獨立處理");
  assert.doesNotMatch(handler.slice(0, loopEnd), /await loadStaff\(\);/,
    "同步迴圈內不得逐頁重載完整名冊");
});
