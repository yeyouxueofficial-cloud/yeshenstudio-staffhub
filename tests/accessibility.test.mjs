import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync("public/style.css", "utf8");

assert.match(css, /:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--accent2\)/s);
assert.match(css, /@media\s*\(pointer:\s*coarse\)[\s\S]*?min-height:\s*44px/);
assert.match(css, /@media\s*\(max-width:\s*600px\)[\s\S]*?font-size:\s*16px/);
assert.match(css, /scroll-snap-type:\s*x proximity/);
assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
assert.match(css, /transition-duration:\s*0\.01ms\s*!important/);

console.log("PASS：鍵盤焦點、觸控尺寸、手機輸入及減少動態效果樣式已配置");

assert.match(css, /\.navigation-drawer/);
assert.match(css, /\.channel-link\.active/);
assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
const html = readFileSync("public/index.html", "utf8");
assert.match(html, /id="nav-open"[^>]*aria-controls="navigation-drawer"/);
assert.match(html, /id="navigation-drawer"[^>]*aria-label="主要導覽"/);
assert.match(html, /class="nav-category"/);
assert.match(html, /data-tab="suggestions"/);
assert.match(html, /data-tab="polls"/);
console.log("PASS：Discord 頻道式導覽具備鍵盤、觸控及無障礙標記");

const app = readFileSync("public/app.js", "utf8");
const privacyHtml = readFileSync("public/privacy.html", "utf8");
const privacyScript = readFileSync("public/privacy.js", "utf8");
const pollsScript = readFileSync("public/polls.js", "utf8");
for (const [tab, permission] of [
  ["staff", "staff.view"],
  ["contributions", "contributions.view"],
  ["polls", "polls.view"],
  ["forum", "forum.view"],
  ["guild-analytics", "guild.analytics.view"]
]) {
  assert.ok(app.includes(`${tab}: "${permission}"`) || app.includes(`"${tab}": "${permission}"`), `首頁分頁缺少 ${permission} 權限映射`);
  assert.ok(privacyHtml.includes(`data-privacy-tab="${tab}" data-permission="${permission}"`), `私隱頁導覽缺少 ${permission} 權限標記`);
  assert.ok(html.includes(`data-tab="${tab}" data-title=`) && html.includes(`data-permission="${permission}"`), `首頁導覽缺少 ${permission} 權限標記`);
}
assert.ok(app.includes('suggestions: ["suggestions.view", "suggestions.create"]'));
assert.ok(html.includes('data-permission-any="suggestions.view,suggestions.create"'));
assert.ok(privacyHtml.includes('data-permission-any="suggestions.view,suggestions.create"'));
assert.ok(privacyScript.includes('querySelectorAll("[data-permission-any]")'));
assert.ok(app.includes('const canRevise = can("suggestions.create") && isOwner'));
assert.ok(pollsScript.includes('can("polls.vote") &&'));
assert.ok(app.includes("function canViewDashboardTab(tab)"));
assert.ok(privacyScript.includes('querySelectorAll(".channel-navigation .nav-category")'));
console.log("PASS：首頁及私隱頁導覽均按相同功能權限顯示");
