import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("public/app.js", "utf8");
const css = readFileSync("public/style.css", "utf8");

test("過期及離線快取提示使用可本地化的 data-cache-label", () => {
  assert.match(css, /\.records\[data-cache-state="stale"\]::before/);
  assert.match(css, /\.records\[data-cache-state="offline"\]::before/);
  assert.match(css, /content:attr\(data-cache-label\)/);
  assert.match(app, /function refreshRecordCacheLabels\(\)/);
  assert.match(app, /list\.dataset\.cacheState === "offline"/);
  assert.match(app, /translateUiText\("目前顯示離線快取資料；更新失敗。"\)/);
  assert.match(app, /translateUiText\("正在更新最新紀錄…"/);
});

test("切換語言會更新提示；成功刷新會清除舊狀態及文字", () => {
  assert.match(app, /function applyUiLocale\(locale\)[\s\S]*?refreshRecordCacheLabels\(\)/);
  assert.match(app, /delete list\.dataset\.cacheState;[\s\S]*?delete list\.dataset\.cacheLabel;/);
  assert.match(app, /"目前顯示離線快取資料；更新失敗。": \{"zh-Hans":".+","en":".+"\}/);
  assert.match(app, /"正在更新最新紀錄…": \{"zh-Hans":".+","en":".+"\}/);
});
