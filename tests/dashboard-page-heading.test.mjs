import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");

test("dashboard heading follows the selected navigation category and page", () => {
  assert.match(html, /id="dashboard-page-category">使用指南/);
  assert.match(html, /id="dashboard-page-heading">教學文檔/);
  assert.doesNotMatch(html, /管理總覽/);
  assert.doesNotMatch(html, /id="dashboard-page-title"/);
  assert.match(app, /selected\.closest\("\.nav-category"\).*?querySelector\("h3"\)/s);
  assert.match(app, /translateUiText\(category\)/);
  assert.match(app, /translateUiText\(pageTitle\)/);
});
