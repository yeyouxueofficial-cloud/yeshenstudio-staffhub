import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync("public/app.js", "utf8");
const html = fs.readFileSync("public/index.html", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));

test("審核意見保留使用者原文，但空白提示可按介面語言翻譯", () => {
  assert.doesNotMatch(app, /\.review-free-text/);
  assert.match(app, /review\.comment \? '<span data-locale-protect>'\+escapeHtml\(review\.comment\)/);
  assert.match(app, /: "沒有留下文字意見"/);
  assert.match(app, /review\.reason \? '<span data-locale-protect class="review-free-text">'\+escapeHtml\(review\.reason\)/);
  assert.match(app, /"沒有附加理由"/);
  assert.match(app, /"未提供理由"/);
  assert.ok(html.includes(`id="app-version">v${packageJson.version}</span>`), "footer version should match package.json");
});
