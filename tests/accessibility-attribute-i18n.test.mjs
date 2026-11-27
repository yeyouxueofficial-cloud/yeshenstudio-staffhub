import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync("public/app.js", "utf8");
const privacy = fs.readFileSync("public/privacy.js", "utf8");
const html = fs.readFileSync("public/index.html", "utf8");
const privacyHtml = fs.readFileSync("public/privacy.html", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));

test("導覽標籤、無障礙名稱及輸入提示均有三語對照", () => {
  const labels = [
    ["打開導覽選單", "打开导航菜单", "Open navigation menu"],
    ["介面語言", "界面语言", "Interface language"],
    ["顯示模式", "显示模式", "Appearance"],
    ["主要導覽", "主要导航", "Main navigation"],
    ["關閉導覽選單", "关闭导航菜单", "Close navigation menu"],
    ["工作空間頻道", "工作空间频道", "Workspace channels"],
    ["身分組篩選", "身份组筛选", "Role filters"],
    ["教學章節及功能導覽", "教学章节及功能导航", "Handbook section navigation"],
    ["輸入關鍵字", "输入关键词", "Enter keywords"],
    ["完整或部分 ID", "完整或部分 ID", "Full or partial ID"],
    ["例如 login_success、contribution_created", "例如 login_success、contribution_created", "e.g. login_success, contribution_created"],
    ["Discord 伺服器圖示", "Discord 服务器图标", "Discord server icon"]
  ];
  for (const [traditional, simplified, english] of labels) {
    assert.ok(app.includes(JSON.stringify(traditional)), `主頁缺少繁體中文鍵：${traditional}`);
    assert.ok(app.includes(JSON.stringify(simplified)), `主頁缺少簡體中文：${traditional}`);
    assert.ok(app.includes(JSON.stringify(english)), `主頁缺少英文：${traditional}`);
  }
  assert.ok(app.includes('"選項一\\n選項二"'), "多行文字框提示應使用實際換行對照");
  for (const [key, simplified, english] of [
    ["主要導覽", "主要导航", "Main navigation"],
    ["工作空間頻道", "工作空间频道", "Workspace channels"],
    ["Discord 伺服器圖示", "Discord 服务器图标", "Discord server icon"]
  ]) {
    assert.ok(privacy.includes(`"${key}":["${simplified}","${english}"]`));
  }
  assert.ok(html.includes('aria-label="主要導覽"'));
  assert.ok(privacyHtml.includes('aria-label="Discord server icon"'));
  assert.ok(html.includes(`id="app-version">v${packageJson.version}</span>`), "footer version should match package.json");
});
