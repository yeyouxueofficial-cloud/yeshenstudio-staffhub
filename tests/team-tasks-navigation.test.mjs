import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("團隊任務分頁加入主導覽及版本標記同步", () => {
  assert.ok(html.includes('data-tab="tasks"'));
  assert.ok(html.includes('id="tasks-panel"'));
  assert.ok(html.includes(`id="app-version">v${packageJson.version}</span>`));
  assert.match(packageJson.version, /^0\\.5\\.\\d+$/);
  assert.match(app, /tasks: "tasks\.view"/);
});
