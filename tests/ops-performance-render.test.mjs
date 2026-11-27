import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync("public/app.js", "utf8");

test("API 效能表格只在營運日誌頁面及展開時更新", () => {
  assert.match(app, /function isOpsPerformanceVisible\(\)\s*\{[\s\S]*?panel && !panel\.hidden && disclosure\?\.open/);
  assert.match(app, /can\("permissions\.manage"\) && isOpsPerformanceVisible\(\)\) renderOpsPerformance\(\)/);
  assert.match(app, /if \(!can\("permissions\.manage"\) \|\| !isOpsPerformanceVisible\(\)\) return/);
  assert.match(app, /ops-performance-disclosure["']\)\?\.addEventListener\("toggle"/);
  assert.match(app, /if \(tab === "ops-logs"\) renderOpsPerformance\(\)/);
});
