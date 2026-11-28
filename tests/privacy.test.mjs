import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../public/privacy.html", import.meta.url), "utf8");
const privacyScript = readFileSync(new URL("../public/privacy.js", import.meta.url), "utf8");

assert.match(html, /<title>夜神教工作人員後台 · 個人資料及私隱聲明<\/title>/);
assert.match(privacyScript, /id="user-menu-language"/);
assert.match(html, /id="nav-open"/);
assert.match(html, /id="guild-avatar"/);
assert.match(html, /id="user-slot"/);
assert.match(html, /data-privacy-tab=/);
assert.doesNotMatch(html, /data-privacy-tab="privacy"/);
assert.match(privacyScript, /ng-language/);
assert.match(privacyScript, /NightGod values staff privacy/);
assert.match(privacyScript, /"夜神教伺服器後台":\["夜神教服务器后台","NightGod Staff Hub"\]/);
assert.match(privacyScript, /document\.documentElement\.lang = locale/);
assert.match(html, /最後更新：2026 年 11 月 28 日/);
assert.match(html, /來源 IP 雜湊後用於短時間速率限制/);
assert.match(html, /不會保存原始 IP 地址/);
assert.doesNotMatch(html, /聲明版本|v0\\.3\\.\\d+/);
assert.match(html, /每次匯出均會留下操作紀錄/);
assert.match(html, /最多涵蓋 31 日及 5,000 筆紀錄/);
assert.match(html, /閒置超過 30 分鐘/);
assert.match(html, /最長有效期限為 12 小時/);
assert.match(html, /原本位於程式碼倉庫的正式 D1 匯出工作流程已移除/);
assert.match(html, /尚未配置獨立的私有異地備份儲存及自動化流程/);
assert.doesNotMatch(html, /Actions Artifact，Artifact 保存 90 日/);
assert.match(html, /論壇訊息/);
assert.match(html, /行事曆資料/);
assert.match(html, /calendar.view/);
assert.doesNotMatch(html, /備份不包含有效登入工作階段及 OAuth 授權狀態/);
assert.doesNotMatch(html, /如日後新增備份或保存安排/);
assert.ok(html.lastIndexOf("<section>") < html.indexOf("</main>"), "all privacy sections should remain inside main");
assert.ok(!html.includes("\\n    <p>"), "HTML must not contain escaped newline text");
assert.ok(!html.includes("登入工作階段安全</h2>"), "obsolete detached session section should be removed");

console.log("PASS：私隱聲明版本、日誌匯出、Session 安全及備份狀態均有準確說明");
