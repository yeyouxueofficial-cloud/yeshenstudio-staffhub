import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("public/app.js", "utf8");

test("語言切換只執行一次全頁文字節點遍歷", () => {
  const localeFunction = app.slice(app.indexOf("function applyUiLocale(locale)"), app.indexOf("const guildAvatarStorageKey"));
  assert.match(localeFunction, /translateUiSubtree\(document\.documentElement, \{ force: true \}\)/);
  assert.doesNotMatch(localeFunction, /createTreeWalker/);
  assert.doesNotMatch(localeFunction, /queueLocaleNode\(node\)/);
  assert.match(app, /function translateUiSubtree\(root\)/);
  assert.match(app, /const walker = document\.createTreeWalker\(root, NodeFilter\.SHOW_TEXT\)/);
});

test("團隊任務統計仍使用目前語言即時更新", () => {
  assert.match(app, /translateUiText\("共 " \+ counts\.all \+ " 項任務"\)/);
  assert.match(app, /function applyUiLocale\(locale\)/);
});
