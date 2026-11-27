import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync("public/app.js", "utf8");
const privacy = fs.readFileSync("public/privacy.js", "utf8");
const html = fs.readFileSync("public/index.html", "utf8");
const privacyHtml = fs.readFileSync("public/privacy.html", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));

function decodeHtml(value) {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#10;/g, "\n")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function extractUiStrings(source) {
  const clean = source
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  const textNodes = [...clean.matchAll(/>([^<>]+)</g)]
    .map(match => decodeHtml(match[1]))
    .filter(value => value.length > 2 && !/^[\s\d.,:;!?()（）·•\-–—]+$/.test(value));
  const attributes = [...clean.matchAll(/\b(?:aria-label|title|placeholder|data-title)="([^"]+)"/g)]
    .map(match => decodeHtml(match[1]));
  return [...textNodes, ...attributes];
}

function ignoredDynamicString(value) {
  return value === "0 / 2,000" ||
    /^v\d+\.\d+\.\d+$/.test(value) ||
    /^第 \d+ 頁$/.test(value) ||
    /^第 \d+ \/ \d+ 頁 · 共 \d+ 項$/.test(value);
}

function appTranslations() {
  const keys = new Set();
  const values = new Set();
  for (const match of app.matchAll(/"((?:[^"\\]|\\.){2,})"\s*:\s*(?:\{|\[)/g)) {
    keys.add(match[1].replace(/\\n/g, "\n").replace(/\\"/g, '"').replace(/\\\\/g, "\\"));
  }
  for (const match of app.matchAll(/"zh-Hans"\s*:\s*"((?:[^"\\]|\\.){2,})"|"en"\s*:\s*"((?:[^"\\]|\\.){2,})"/g)) {
    if (match[1]) values.add(match[1].replace(/\\n/g, "\n"));
    if (match[2]) values.add(match[2].replace(/\\n/g, "\n"));
  }
  for (const match of app.matchAll(/UI_TRANSLATION_REVERSE\["([^"]+)"\]\s*=\s*"([^"]+)"/g)) {
    keys.add(match[1]);
    values.add(match[2]);
  }
  return { keys, values };
}

function privacyTranslations() {
  const keys = new Set();
  const values = new Set();
  for (const match of privacy.matchAll(/"((?:[^"\\]|\\.){2,})"\s*:\s*\[/g)) keys.add(match[1]);
  for (const match of privacy.matchAll(/\["([^"\\]{2,})","([^"\\]{2,})"\]/g)) {
    values.add(match[1]);
    values.add(match[2]);
  }
  return { keys, values };
}

test("主頁及私隱頁所有固定文字節點與無障礙屬性均有語言對照", () => {
  const main = appTranslations();
  const privacyMap = privacyTranslations();
  const missingMain = [...new Set(extractUiStrings(html).filter(value =>
    !ignoredDynamicString(value) && !main.keys.has(value) && !main.values.has(value)
  ))];
  const missingPrivacy = [...new Set(extractUiStrings(privacyHtml).filter(value =>
    !ignoredDynamicString(value) && !privacyMap.keys.has(value) && !privacyMap.values.has(value)
  ))];
  assert.deepEqual(missingMain, [], "主頁有未翻譯的固定介面文字");
  assert.deepEqual(missingPrivacy, [], "私隱頁有未翻譯的固定介面文字");
  assert.ok(html.includes('id="app-version">v' + packageJson.version + "</span>"), "footer version should match package.json");
});

test("動態工作人員及營運介面文字會套用目前語言", () => {
  for (const label of [
    "已編輯", "在線", "離線", "隱身已開啟", "隱身已關閉",
    "撤銷此帳戶所有登入", "權限管理入口為受保護授權，不能在此新增或撤銷。",
    "選擇身分組以查看及修改權限。", "符合目前條件：訪客 "
  ]) {
    assert.ok(app.includes(label), `缺少動態介面翻譯：${label}`);
  }
  assert.match(app, /translateUiText\(\s*['"]貢獻 ['"]\s*\+/);
  assert.match(app, /translateUiText\(\(staff\.discordId/);
  assert.match(app, /translateUiText\(\s*['"]撤銷此帳戶所有登入['"]\s*\)/);
  assert.match(app, /translateUiText\(\s*PERMISSION_LABELS\[permission\]/);
  assert.match(app, /translateUiText\(\s*PERMISSION_GROUPS\[group\]/);
  assert.match(app, /translateUiText\(\x60名冊同步：\$\{syncText\}/);
  assert.match(app, /permissionSummary = \/\^已開放/);
  assert.match(app, /updatePermissionSummary\(\)/);
  assert.match(app, /translateUiText\(role\.title\)/);
  assert.match(app, /translateUiText\("正在更新最新紀錄"\)/);
  assert.match(app, /translateUiText\("載入中…"/);

});
