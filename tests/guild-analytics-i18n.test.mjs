import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync("public/app.js", "utf8");
const html = fs.readFileSync("public/index.html", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));

test("伺服器分析的靜態介面文字提供簡體中文及英文翻譯", () => {
  for (const phrase of [
    "Discord 伺服器即時概況、頻道結構及已配置工作人員身分組分布",
    "尚未載入分析資料",
    "載入伺服器分析資料中…",
    "注意：Discord 成員及在線人數為 API 提供的約數；身分組分布只統計本網站已同步的工作人員。歷史增減趨勢尚未開始累積，不會以即時快照假裝成歷史數據。"
  ]) {
    assert.ok(app.includes(JSON.stringify(phrase)), `缺少翻譯鍵：${phrase}`);
  }
  assert.match(app, /"zh-Hans":\s*"Discord 服务器实时概况/);
  assert.match(app, /"en":\s*"Live Discord server overview/);
  assert.match(app, /"zh-Hans":\s*"尚未加载分析数据"/);
  assert.match(app, /"en":\s*"Analytics data has not been loaded"/);
  assert.ok(html.includes(`id="app-version">v${packageJson.version}</span>`), "footer version should match package.json");
});
