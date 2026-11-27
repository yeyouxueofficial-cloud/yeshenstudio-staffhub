import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync("public/app.js", "utf8");
const privacy = fs.readFileSync("public/privacy.js", "utf8");
const html = fs.readFileSync("public/index.html", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));

test("主頁及私隱頁的英文裝飾標題會正確轉換成繁體中文", () => {
  for (const [traditional, simplified, english] of [
    ["正在驗證", "正在验证", "AUTHENTICATING"],
    ["工作人員專用管理平台", "工作人员专用管理平台", "PRIVATE STAFF MANAGEMENT"],
    ["工作人員使用指南", "工作人员使用指南", "STAFF HUB HANDBOOK"],
    ["工作人員管理", "工作人员管理", "STAFF MANAGEMENT"]
  ]) {
    assert.ok(app.includes(JSON.stringify(traditional)), `主頁缺少繁體中文：${traditional}`);
    assert.ok(app.includes(JSON.stringify(simplified)), `主頁缺少簡體中文：${traditional}`);
    assert.ok(app.includes(JSON.stringify(english)), `主頁缺少英文：${traditional}`);
  }
  assert.ok(app.includes('UI_TRANSLATION_REVERSE["OVERVIEW"] = "總覽"'));
  assert.ok(app.includes('UI_TRANSLATION_REVERSE["WORKSPACE"] = "工作空間"'));
  assert.ok(privacy.includes('"工作人員管理":["工作人员管理","STAFF MANAGEMENT"]'));
  assert.ok(privacy.includes('"工作空間":["工作空间","WORKSPACE"]'));
  assert.ok(html.includes(`id="app-version">v${packageJson.version}</span>`), "footer version should match package.json");
});
