import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync("public/app.js", "utf8");
const polls = fs.readFileSync("public/polls.js", "utf8");
const html = fs.readFileSync("public/index.html", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));

test("投票中心的提示、確認視窗、票數標籤及錯誤訊息支援三語", () => {
  for (const phrase of [
    "正在載入投票資料……",
    "建立中……",
    "投票草稿已建立。",
    "請先選擇一個投票選項。",
    "確定提交選票？提交後不能更改。",
    "投票成功。",
    "確定刪除這項投票？它會從公開列表隱藏，投票及審計資料會保留。",
    "投票狀態已更新。",
    "你已經投過票，每項投票只可提交一次。",
    "這項投票仍是草稿，尚未開放。",
    "這項投票已不接受新選票。"
  ]) {
    assert.ok(app.includes(JSON.stringify(phrase)), `缺少投票介面翻譯：${phrase}`);
  }
  assert.match(app, /"總票數":\["总票数","Total votes"\]/);
  assert.match(app, /pollVotePercent/);
  assert.match(app, /pollStatusConfirm/);
  assert.match(app, /window\.translateUiText = translateUiText/);
  assert.match(polls, /confirm\(window\.translateUiText\?\./);
  assert.match(polls, /alert\(window\.translateUiText\?\./);
  assert.doesNotMatch(polls, /alert\(error\.message\)/);
  assert.ok(html.includes(`id="app-version">v${packageJson.version}</span>`), "footer version should match package.json");
});
