import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync("public/index.html", "utf8");
const worker = fs.readFileSync("src/index.js", "utf8");
const workflow = fs.readFileSync(".github/workflows/deploy.yml", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));

test("頁尾版本號直接手動維護，與套件版本一致", () => {
  assert.ok(html.includes('<span id="app-version">v' + packageJson.version + '</span>'));
  assert.doesNotMatch(html, /data-version-slot|__APP_VERSION__/);
  assert.doesNotMatch(worker, /injectAppVersion|env\.APP_VERSION/);
  assert.doesNotMatch(workflow, /Generate displayed version|APP_VERSION/);
});

test("首頁及前端資產可儲存並重新驗證；API 資料仍禁止快取", () => {
  assert.match(worker, /Cache-Control", "no-cache, must-revalidate"/);
  assert.ok(worker.includes('"/time.js"'));
  assert.ok(worker.includes('"/app.js"'));
  assert.ok(worker.includes('"/style.css"'));
  assert.ok(worker.includes('"cache-control": "no-store"'));
});
