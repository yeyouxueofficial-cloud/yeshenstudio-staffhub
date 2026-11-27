import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync("public/index.html", "utf8");
const app = readFileSync("public/app.js", "utf8");

// 初始 HTML 只顯示驗證狀態，未確認登入狀態前不顯示訪客登入頁或後台。
assert.match(html, /id="auth-loading"[^>]*role="status"/);
assert.match(html, /id="welcome" class="hero" hidden/);
assert.match(html, /id="dashboard" hidden/);
assert.match(html, /id="auth-retry"[^>]*hidden/);
assert.match(app, /const me = await api\("\/api\/me"\);/);

// API 錯誤保留 HTTP 狀態碼，讓登入失效與暫時性故障可以分流。
assert.match(app, /error\.status = res\.status/);
assert.match(app, /if \(error\.status === 401 \|\| error\.message === "請先登入"\)/);

// 只有明確 401 才顯示登入入口；其他錯誤維持驗證畫面並提供重新連線。
const authCatch = app.slice(app.indexOf("  } catch (error) {", app.indexOf("async function boot()")), app.indexOf("\n}\n\nfunction populateStaffRoleFilter"));
assert.match(authCatch, /error\.status === 401/);
assert.match(authCatch, /\$\("#welcome"\)\.hidden = true/);
assert.match(authCatch, /\$\("#auth-retry"\)\.hidden = false/);
assert.doesNotMatch(authCatch, /\$\("#welcome"\)\.innerHTML/);
console.log("PASS：重新整理時只把明確 401 視為未登入；暫時性錯誤不再顯示登入頁");
