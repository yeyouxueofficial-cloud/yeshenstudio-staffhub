import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync("public/app.js", "utf8");
const html = fs.readFileSync("public/index.html", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));

test("原生提示、確認視窗及輸入視窗均按介面語言顯示", () => {
  assert.match(app, /alert\(translateUiText\(/);
  assert.match(app, /confirm\(translateUiText\(/);
  assert.match(app, /prompt\(translateUiText\(/);
  assert.doesNotMatch(app, /alert\(error\.message/);
  assert.doesNotMatch(app, /confirm\(["']/);
  assert.doesNotMatch(app, /prompt\(["']/);
  assert.match(app, /permissionSaveConfirm/);
  assert.match(app, /revokedSessions/);
  assert.match(app, /網站權限變更/);
  assert.ok(html.includes(`id="app-version">v${packageJson.version}</span>`), "footer version should match package.json");
});
