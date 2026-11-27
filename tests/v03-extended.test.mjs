import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import app from "../src/index.js";

const raw = new DatabaseSync(":memory:");
raw.exec("PRAGMA foreign_keys = ON");
raw.exec(readFileSync("schema.sql", "utf8"));
for (const file of ["migrations/0002_v02.sql", "migrations/0003_role_refresh.sql", "migrations/0004_v03_core.sql", "migrations/0005_v04_audit_presence.sql", "migrations/0006_v032_presence_privacy.sql", "migrations/0007_v035_visitor_tracking.sql", "migrations/0008_v038_session_security.sql", "migrations/0009_v0314_log_indexes.sql", "migrations/0010_v044_staff_sync_lease.sql", "migrations/0011_v0414_role_verification.sql", "migrations/0012_v0415_force_legacy_role_recheck.sql", "migrations/0013_v053_forum.sql", "migrations/0016_v0534_intern_role.sql"]) {
  raw.exec(readFileSync(file, "utf8"));
}
const db = {
  async batch(statements) {
    raw.exec("BEGIN");
    try {
      const results = statements.map(item => {
        const statement = raw.prepare(item._sql);
        if (/^\s*SELECT\b/i.test(item._sql)) {
          return { success: true, results: statement.all(...item._args), meta: { changes: 0, last_row_id: 0 } };
        }
        const result = statement.run(...item._args);
        return { success: true, meta: { changes: Number(result.changes), last_row_id: Number(result.lastInsertRowid || 0) } };
      });
      raw.exec("COMMIT");
      return results;
    } catch (error) { raw.exec("ROLLBACK"); throw error; }
  },
  prepare(sql) {
    return {
      bind(...args) {
        const statement = raw.prepare(sql);
        return {
          _sql: sql,
          _args: args,
          first: async () => statement.get(...args) || null,
          all: async () => ({ results: statement.all(...args) }),
          run: async () => {
            const result = statement.run(...args);
            return { success: true, meta: { changes: Number(result.changes), last_row_id: Number(result.lastInsertRowid || 0) } };
          }
        };
      },
      first: async () => raw.prepare(sql).get() || null,
      all: async () => ({ results: raw.prepare(sql).all() }),
      run: async () => {
        const result = raw.prepare(sql).run();
        return { success: true, meta: { changes: Number(result.changes) } };
      }
    };
  }
};
const roles = {
  operator: "1132601307006517360",
  admin: "1063490366222893066",
  moderator: "1133269378310361168",
  patrol: "1159793180615643156"
};
const roleMap = Object.fromEntries(Object.entries(roles).map(([key, id], index) => [id, {
  title: key, rank: 600 - index * 100, canManage: key === "operator"
}]));
const roleMapJSON = JSON.stringify(roleMap);
const users = [
  { id: "400000000000000001", token: "operator-token", role: roles.operator },
  { id: "400000000000000002", token: "patrol-token", role: roles.patrol }
];
const now = new Date().toISOString();
const nowSec = Math.floor(Date.now() / 1000);
const expiry = nowSec + 3600;
async function hash(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}
for (const user of users) {
  raw.prepare(`INSERT INTO staff (
    discord_id, username, global_name, role_ids_json, role_title, rank,
    can_manage, status, first_seen_at, last_seen_at, roles_checked_at
  ) VALUES (?, ?, ?, ?, '測試', 600, 1, 'active', ?, ?, ?)`)
    .run(user.id, user.id, user.id, JSON.stringify([user.role]), now, now, nowSec);
  raw.prepare("INSERT INTO sessions(token_hash,discord_id,expires_at,last_seen_at) VALUES(?,?,?,?)")
    .run(await hash(user.token), user.id, expiry, nowSec);
}
raw.prepare("UPDATE staff SET roles_verified_at=? WHERE status='active'").run(nowSec);

// 理事會具有 audit.view，但不具 permissions.manage；後台營運日誌仍必須拒絕存取。
const councilId = "400000000000000003";
const councilToken = "council-token";
raw.prepare(`INSERT INTO staff (
  discord_id, username, global_name, role_ids_json, role_title, rank,
  can_manage, status, first_seen_at, last_seen_at, roles_checked_at, roles_verified_at
) VALUES (?, 'council-test', 'council-test', ?, '理事會', 500, 1, 'active', ?, ?, ?, ?)`)
  .run(councilId, JSON.stringify(["1559400878317519184"]), now, now, nowSec, nowSec);
raw.prepare("INSERT INTO sessions(token_hash,discord_id,expires_at,last_seen_at) VALUES(?,?,?,?)")
  .run(await hash(councilToken), councilId, expiry, nowSec);

raw.prepare(`INSERT INTO staff (
  discord_id, username, global_name, role_ids_json, role_title, rank,
  can_manage, status, first_seen_at, last_seen_at
) VALUES ('400000000000000099','old','old','[]','舊職員',0,0,'active',?,?)`).run(now, now);
const env = {
  DB: db,
  DISCORD_GUILD_ID: "982514140943896656",
  DISCORD_BOT_TOKEN: "fake-token",
  ROLE_MAP_JSON: roleMapJSON,
  ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) }
};
async function call(path, token, method = "GET", body, ctx) {
  return app.fetch(new Request(`https://example.test${path}`, {
    method,
    headers: { Origin: "https://example.test", Cookie: `ng_session=${token}`, ...(body ? { "content-type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {})
  }), env, ctx);
}

const originalFetch = globalThis.fetch;
try {
  // /api/me 位於一般 /api/ 路由之前，仍必須套用 API 讀取速率限制。
  env.API_READ_RATE_LIMITER = { limit: async () => ({ success: false }) };
  let meResponse = await call("/api/me", "operator-token");
  assert.equal(meResponse.status, 429);
  assert.equal(meResponse.headers.get("retry-after"), "60");
  env.API_READ_RATE_LIMITER = { limit: async () => ({ success: true }) };
  meResponse = await call("/api/me", "operator-token");
  assert.equal(meResponse.status, 200);
  const me = await meResponse.json();
  assert.equal(me.staff.discordId, users[0].id);
  assert.ok(me.permissions.includes("permissions.manage"));
  assert.equal(meResponse.headers.get("x-content-type-options"), "nosniff");
  assert.equal(meResponse.headers.get("x-frame-options"), "DENY");
  assert.match(meResponse.headers.get("content-security-policy") || "", /object-src 'none'/);
  assert.match(meResponse.headers.get("strict-transport-security") || "", /max-age=31536000/);

  // 論壇增量輪詢只傳送新訊息，不應每 15 秒重複傳送完整身分組中繼資料。
  raw.prepare("INSERT INTO forum_messages(author_discord_id,content,created_at) VALUES(?,?,?)")
    .run(users[0].id, "論壇初始訊息", now);
  let forumResponse = await call("/api/forum/messages", "operator-token");
  assert.equal(forumResponse.status, 200);
  const initialForum = await forumResponse.json();
  assert.equal(initialForum.messages.length, 1);
  assert.ok(Object.hasOwn(initialForum, "roles"));
  raw.prepare("INSERT INTO forum_messages(author_discord_id,content,created_at) VALUES(?,?,?)")
    .run(users[1].id, "論壇新增訊息", now);
  forumResponse = await call("/api/forum/messages?afterId=" + initialForum.messages[0].id, "operator-token");
  assert.equal(forumResponse.status, 200);
  const incrementalForum = await forumResponse.json();
  assert.equal(incrementalForum.messages.length, 1);
  assert.equal(incrementalForum.messages[0].content, "論壇新增訊息");
  assert.equal(Object.hasOwn(incrementalForum, "roles"), false);
  console.log("PASS：論壇增量輪詢只傳送新增訊息，不重複傳送身分組中繼資料");

  // 貢獻列表不可等待 Discord 角色顏色 API；角色中繼資料在背景刷新。
  raw.prepare("INSERT INTO contributions(staff_discord_id,category,description,points,created_by,created_at) VALUES(?,?,?,?,?,?)")
    .run(users[1].id, "測試", "非阻塞角色中繼資料測試", 1, users[0].id, now);
  let resolveDiscordRoles;
  globalThis.fetch = () => new Promise(resolve => { resolveDiscordRoles = resolve; });
  const backgroundTasks = [];
  const contributionContext = { waitUntil(promise) { backgroundTasks.push(promise); } };
  const contributionResponse = await call("/api/contributions", "operator-token", "GET", undefined, contributionContext);
  assert.equal(contributionResponse.status, 200);
  const contributionData = await contributionResponse.json();
  assert.equal(contributionData.contributions.length, 1);
  assert.ok(Array.isArray(contributionData.roles));
  assert.ok(backgroundTasks.length >= 1);
  assert.equal(typeof resolveDiscordRoles, "function");
  resolveDiscordRoles(new Response(JSON.stringify([
    { id: roles.operator, color: 5793266 },
    { id: roles.patrol, color: 0 }
  ]), { status: 200, headers: { "content-type": "application/json" } }));
  await Promise.all(backgroundTasks);
  globalThis.fetch = originalFetch;
  console.log("PASS：貢獻列表不等待 Discord 角色中繼資料，背景刷新成功");


  // 寫入 API 必須拒絕缺少 Origin、偽造 Origin 及跨站 Fetch Metadata。
  const csrfBaseline = raw.prepare("SELECT presence_hidden FROM staff WHERE discord_id=?").get(users[1].id).presence_hidden;
  const csrfRequests = [
    new Request("https://example.test/api/staff/"+users[1].id+"/presence", {
      method: "PATCH", headers: { Cookie: "ng_session=operator-token", "content-type": "application/json" },
      body: JSON.stringify({ hidden: true })
    }),
    new Request("https://example.test/api/staff/"+users[1].id+"/presence", {
      method: "PATCH", headers: { Cookie: "ng_session=operator-token", Origin: "https://attacker.example", "content-type": "application/json" },
      body: JSON.stringify({ hidden: true })
    }),
    new Request("https://example.test/api/staff/"+users[1].id+"/presence", {
      method: "PATCH", headers: { Cookie: "ng_session=operator-token", Origin: "https://example.test", "Sec-Fetch-Site": "cross-site", "content-type": "application/json" },
      body: JSON.stringify({ hidden: true })
    })
  ];
  for (const csrfRequest of csrfRequests) {
    const csrfResponse = await app.fetch(csrfRequest, env);
    assert.equal(csrfResponse.status, 403);
  }
  assert.equal(raw.prepare("SELECT presence_hidden FROM staff WHERE discord_id=?").get(users[1].id).presence_hidden, csrfBaseline);

  // 已登入寫入操作及 OAuth 登入入口均必須受獨立速率限制保護。
  env.WRITE_RATE_LIMITER = { limit: async () => ({ success: false }) };
  const writeLimited = await call("/api/staff/"+users[1].id+"/presence", "operator-token", "PATCH", { hidden: true });
  assert.equal(writeLimited.status, 429);
  assert.equal(writeLimited.headers.get("retry-after"), "60");
  assert.equal(raw.prepare("SELECT presence_hidden FROM staff WHERE discord_id=?").get(users[1].id).presence_hidden, csrfBaseline);
  delete env.WRITE_RATE_LIMITER;

  env.LOGIN_RATE_LIMITER = { limit: async () => ({ success: false }) };
  const oauthStateCount = raw.prepare("SELECT COUNT(*) AS n FROM oauth_states").get().n;
  const loginLimited = await app.fetch(new Request("https://example.test/auth/login", {
    headers: { "CF-Connecting-IP": "192.0.2.10" }
  }), env);
  assert.equal(loginLimited.status, 429);
  assert.equal(loginLimited.headers.get("retry-after"), "60");
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM oauth_states").get().n, oauthStateCount);
  assert.ok(raw.prepare("SELECT COUNT(*) AS n FROM system_activity_logs WHERE event_type='rate_limited' AND route='/auth/login'").get().n >= 1);
  delete env.LOGIN_RATE_LIMITER;

  delete env.API_READ_RATE_LIMITER;
  console.log("PASS：安全回應標頭、CSRF 及登入／寫入速率限制均受保護");

  // 訪問紀錄只需確認 Session 歸屬，不應為公開頁面或追蹤請求觸發 Discord 身分組核實。
  raw.prepare("UPDATE staff SET roles_checked_at=0, roles_verified_at=? WHERE discord_id=?").run(nowSec, users[0].id);
  let visitorDiscordFetches = 0;
  globalThis.fetch = async () => { visitorDiscordFetches++; throw new Error("visitor logging must not call Discord"); };
  const visitResponse = await call("/track/visit", "operator-token", "POST", { path: "/dashboard/staff" });
  assert.equal(visitResponse.status, 200);
  assert.equal(visitorDiscordFetches, 0);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM site_visit_logs WHERE actor_discord_id=? AND path='/dashboard/staff'").get(users[0].id).n, 1);

  env.ASSETS = { fetch: async () => new Response("ok", { status: 200, headers: { "content-type": "text/html" } }) };
  const htmlResponse = await app.fetch(new Request("https://example.test/", {
    headers: { Accept: "text/html", Cookie: "ng_session=operator-token", Origin: "https://example.test" }
  }), env);
  assert.equal(htmlResponse.status, 200);
  assert.equal(visitorDiscordFetches, 0);
  assert.ok(Number(raw.prepare("SELECT COUNT(*) AS n FROM site_visit_logs WHERE actor_discord_id=? AND path='/'").get(users[0].id).n) >= 1);
  globalThis.fetch = originalFetch;
  raw.prepare("UPDATE staff SET roles_checked_at=? WHERE discord_id=?").run(nowSec, users[0].id);
  console.log("PASS：訪問紀錄使用唯讀 Session 歸屬查詢，不觸發 Discord 核實或改變授權狀態");

  // Discord 長時間故障時，最多容許 15 分鐘沿用最後成功核實的身分組。
  raw.prepare("UPDATE staff SET roles_checked_at=?, roles_verified_at=? WHERE discord_id=?")
    .run(nowSec - 300, nowSec - 901, users[0].id);
  globalThis.fetch = async () => { throw new Error("simulated Discord role verification outage"); };
  let response = await call("/api/me", "operator-token");
  assert.equal(response.status, 401);
  raw.prepare("UPDATE staff SET roles_checked_at=?, roles_verified_at=? WHERE discord_id=?")
    .run(nowSec - 300, nowSec - 899, users[0].id);
  response = await call("/api/me", "operator-token");
  assert.equal(response.status, 200);
  globalThis.fetch = originalFetch;
  console.log("PASS：Discord 暫時故障保留 15 分鐘寬限，超時後停止授權");

  response = await call("/api/permission-simulator", "operator-token");
  assert.equal(response.status, 200);
  const simulator = await response.json();
  assert.equal(simulator.roles[roles.operator].title, "operator");
  assert.ok(simulator.permissions.includes("permissions.manage"));

  response = await call("/api/ops/sessions", "operator-token");
  assert.equal(response.status, 200);
  const sessionSummary = await response.json();
  assert.ok(sessionSummary.sessions.some(item => item.discord_id === users[1].id));
  assert.equal(JSON.stringify(sessionSummary).includes("patrol-token"), false);
  const staleTokenHash = await hash("stale-session-token");
  raw.prepare("INSERT INTO sessions(token_hash,discord_id,expires_at,last_seen_at) VALUES(?,?,?,?)")
    .run(staleTokenHash, users[1].id, expiry, nowSec - 31 * 60);
  response = await call("/api/ops/sessions", "operator-token");
  const cleanedSessions = await response.json();
  assert.equal(cleanedSessions.expiredCleaned, 1);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM sessions WHERE token_hash=?").get(staleTokenHash).n, 0);
  console.log("PASS：工作階段管理會清理已閒置逾時的 Session");

  console.log("PASS：營運方可查看登入摘要且不會取得 Session Token");

  response = await call("/api/permission-simulator", "patrol-token");
  assert.equal(response.status, 403);

  response = await call("/api/staff", councilToken);
  assert.equal(response.status, 200);
  response = await call("/api/ops/logs", councilToken);
  assert.equal(response.status, 403);
  response = await call("/api/ops/sessions", councilToken);
  assert.equal(response.status, 403);
  response = await call("/api/permission-simulator", councilToken);
  assert.equal(response.status, 403);
  console.log("PASS：理事會可使用獲授權的一般名冊功能，但不能越權讀取營運方日誌、Session 或權限模擬器");
  console.log("PASS：只有真實營運方可讀取權限模擬器資料");

  // 後台日誌必須由伺服器端權限保護，並驗證篩選及 CSV 公式注入防護。
  response = await call("/api/ops/logs", "patrol-token");
  assert.equal(response.status, 403);
  response = await call("/api/ops/logs", "");
  assert.equal(response.status, 401);

  const logDate = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
  raw.prepare("INSERT INTO audit_logs(actor_discord_id,action,target_discord_id,details,created_at) VALUES(?,?,?,?,?)")
    .run(users[0].id, "test_export", users[1].id, "=1+1,formula-proof", now);
  response = await call("/api/ops/logs?from="+logDate+"&to="+logDate+"&eventType=test_export&q=formula-proof", "operator-token");
  assert.equal(response.status, 200);
  const logPage = await response.json();
  assert.equal(logPage.audits.length, 1);
  assert.equal(logPage.audits[0].action, "test_export");
  assert.equal(logPage.audits[0].details, "=1+1,formula-proof");
  assert.equal(logPage.totals.audits, 1);

  response = await call("/api/ops/logs?from=2026-02-30&to=2026-02-30", "operator-token");
  assert.equal(response.status, 400);
  response = await call("/api/ops/logs?auditsPage=0", "operator-token");
  assert.equal(response.status, 400);

  response = await call("/api/ops/logs/export?from="+logDate+"&to="+logDate+"&eventType=test_export&q=formula-proof", "operator-token");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /text\/csv/);
  assert.match(response.headers.get("cache-control"), /no-store/);
  const exportedCsv = await response.text();
  assert.match(exportedCsv, /"'=1\+1,formula-proof"/);
  assert.match(exportedCsv, /UTC\+8/);
  // 公式前置空白不能繞過 CSV 匯出防護。
  raw.prepare("INSERT INTO audit_logs(actor_discord_id,action,target_discord_id,details,created_at) VALUES(?,?,?,?,?)")
    .run(users[0].id, "test_export_whitespace", users[1].id, "  =2+2,leading-proof", now);
  response = await call("/api/ops/logs/export?from="+logDate+"&to="+logDate+"&eventType=test_export_whitespace&q=leading-proof", "operator-token");
  assert.equal(response.status, 200);
  const whitespaceCsv = await response.text();
  assert.match(whitespaceCsv, /"'  =2\+2,leading-proof"/);
  // 安全監察只以近期事件作聚合提示，不會將 IP 或其他個人識別資料放入警報。
  const recentStamp = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  for (let i=0;i<5;i++) raw.prepare("INSERT INTO system_activity_logs(actor_discord_id,event_type,method,route,status_code,details,created_at) VALUES(?,?,?,?,?,?,?)")
    .run(null,"access_denied","GET","/api/private-test",403,"{}",recentStamp);
  for (let i=0;i<3;i++) raw.prepare("INSERT INTO system_activity_logs(actor_discord_id,event_type,method,route,status_code,details,created_at) VALUES(?,?,?,?,?,?,?)")
    .run(null,"server_error","GET","/api/failure-test",500,"{}",recentStamp);
  response = await call("/api/no-such-endpoint", "operator-token");
  assert.equal(response.status, 404);
  response = await call("/api/ops/logs/monitoring", "operator-token");
  assert.equal(response.status, 200);
  const monitoringData = await response.json();
  assert.ok(monitoringData.monitoring.alerts.some(item => item.eventType === "access_denied" && item.eventCount === 5));
  assert.ok(monitoringData.monitoring.alerts.some(item => item.eventType === "server_error" && item.eventCount === 3));
  assert.ok(monitoringData.monitoring.last24h.access_denied >= 5);
  assert.equal(JSON.stringify(monitoringData.monitoring).includes("192.0.2."), false);
  response = await call("/api/ops/logs", "operator-token");
  assert.equal(response.status, 200);
  const logsData = await response.json();
  assert.equal(Object.hasOwn(logsData, "monitoring"), false);
  assert.ok((logsData.visitors||[]).every(item => !Object.hasOwn(item, "visitor_key_hash")));
  assert.ok((logsData.users||[]).every(item => !Object.hasOwn(item, "visitor_key_hash")));
  assert.ok(logsData.security.some(item => item.event_type === "request_rejected"));
  console.log("PASS：安全監察會識別近期拒絕／伺服器錯誤聚集，且只輸出聚合統計");

  console.log("PASS：後台日誌只允許營運方讀取；篩選、日期／頁碼驗證及 CSV 公式注入防護正常");


  // 撤銷與審計必須同一交易；審計寫入失敗時不得先刪除 Session。
  raw.exec(`CREATE TRIGGER reject_session_revoke_audit BEFORE INSERT ON audit_logs
    WHEN NEW.action='staff_sessions_revoked'
    BEGIN SELECT RAISE(ABORT, 'simulated audit failure'); END;`);
  response = await call("/api/ops/sessions/"+users[1].id+"/revoke", "operator-token", "POST", {});
  assert.ok(response.status >= 500);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM sessions WHERE discord_id=?").get(users[1].id).n, 1);
  raw.exec("DROP TRIGGER reject_session_revoke_audit");
  response = await call("/api/ops/sessions/"+users[1].id+"/revoke", "operator-token", "POST", {});
  assert.equal(response.status, 200);
  assert.equal((await response.json()).revoked, 1);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM sessions WHERE discord_id=?").get(users[1].id).n, 0);
  const freshOperatorToken = "operator-fresh-session-token";
  raw.prepare("INSERT INTO sessions(token_hash,discord_id,expires_at,last_seen_at) VALUES(?,?,?,?)")
    .run(await hash(freshOperatorToken), users[0].id, expiry, nowSec);
  response = await call("/api/ops/sessions/"+users[0].id+"/revoke", freshOperatorToken, "POST", {});
  assert.equal(response.status, 400);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM sessions WHERE discord_id=?").get(users[0].id).n, 2);
  console.log("PASS：撤銷及審計採原子交易，失敗會回滾，並禁止撤銷自己的登入");

  // 隱身設定及審計必須原子提交；審計失敗時不能留下未記錄的狀態變更。
  const presenceBefore = raw.prepare("SELECT presence_hidden FROM staff WHERE discord_id=?").get(users[1].id).presence_hidden;
  raw.exec(`CREATE TRIGGER reject_presence_audit BEFORE INSERT ON audit_logs
    WHEN NEW.action='staff_presence_visibility_changed'
    BEGIN SELECT RAISE(ABORT, 'simulated presence audit failure'); END;`);
  response = await call("/api/staff/"+users[1].id+"/presence", "operator-token", "PATCH", { hidden: true });
  assert.ok(response.status >= 500);
  assert.equal(raw.prepare("SELECT presence_hidden FROM staff WHERE discord_id=?").get(users[1].id).presence_hidden, presenceBefore);
  raw.exec("DROP TRIGGER reject_presence_audit");
  response = await call("/api/staff/"+users[1].id+"/presence", "operator-token", "PATCH", { hidden: true });
  assert.equal(response.status, 200);
  assert.equal(raw.prepare("SELECT presence_hidden FROM staff WHERE discord_id=?").get(users[1].id).presence_hidden, 1);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action='staff_presence_visibility_changed' AND target_discord_id=?").get(users[1].id).n, 1);
  response = await call("/api/staff/"+users[1].id+"/presence", "operator-token", "PATCH", { hidden: "true" });
  assert.equal(response.status, 400);
  assert.equal(raw.prepare("SELECT presence_hidden FROM staff WHERE discord_id=?").get(users[1].id).presence_hidden, 1);
  console.log("PASS：隱身設定與審計原子提交，失敗回滾且輸入型別受驗證");

  // 貢獻紀錄編輯、審核、退回及刪除均必須與審計一致。
  const contributionInsert = raw.prepare(`
    INSERT INTO contributions(staff_discord_id,category,description,points,created_by,created_at,status)
    VALUES(?,?,?,?,?,?,'active')
  `).run(users[1].id, "原子測試", "原始內容", 3, users[0].id, now);
  const contributionId = Number(contributionInsert.lastInsertRowid);

  raw.exec(`CREATE TRIGGER reject_contribution_edit_audit BEFORE INSERT ON audit_logs
    WHEN NEW.action='contribution_edited'
    BEGIN SELECT RAISE(ABORT, 'simulated contribution edit audit failure'); END;`);
  response = await call("/api/contributions/"+contributionId, "operator-token", "PATCH", {
    category: "已修改", description: "修改內容", points: 5, staffDiscordId: users[1].id
  });
  assert.ok(response.status >= 500);
  let contributionState = raw.prepare("SELECT category,description,points FROM contributions WHERE id=?").get(contributionId);
  assert.equal(contributionState.category, "原子測試");
  assert.equal(contributionState.description, "原始內容");
  assert.equal(contributionState.points, 3);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM contribution_history WHERE contribution_id=?").get(contributionId).n, 0);
  raw.exec("DROP TRIGGER reject_contribution_edit_audit");
  response = await call("/api/contributions/"+contributionId, "operator-token", "PATCH", {
    category: "已修改", description: "修改內容", points: 5, staffDiscordId: users[1].id
  });
  assert.equal(response.status, 200);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM contribution_history WHERE contribution_id=?").get(contributionId).n, 1);

  raw.exec(`CREATE TRIGGER reject_contribution_review_audit BEFORE INSERT ON audit_logs
    WHEN NEW.action='contribution_reviewed'
    BEGIN SELECT RAISE(ABORT, 'simulated contribution review audit failure'); END;`);
  response = await call("/api/contributions/"+contributionId+"/review", "operator-token", "POST", { decision: "agree", reason: "審核測試" });
  assert.ok(response.status >= 500);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM contribution_reviews WHERE contribution_id=?").get(contributionId).n, 0);
  raw.exec("DROP TRIGGER reject_contribution_review_audit");
  response = await call("/api/contributions/"+contributionId+"/review", "operator-token", "POST", { decision: "agree", reason: "審核測試" });
  assert.equal(response.status, 200);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM contribution_reviews WHERE contribution_id=?").get(contributionId).n, 1);

  raw.exec(`CREATE TRIGGER reject_contribution_return_audit BEFORE INSERT ON audit_logs
    WHEN NEW.action='contribution_returned'
    BEGIN SELECT RAISE(ABORT, 'simulated contribution return audit failure'); END;`);
  response = await call("/api/contributions/"+contributionId+"/return", "operator-token", "POST", { reason: "退回測試" });
  assert.ok(response.status >= 500);
  assert.equal(raw.prepare("SELECT status FROM contributions WHERE id=?").get(contributionId).status, "active");
  raw.exec("DROP TRIGGER reject_contribution_return_audit");
  response = await call("/api/contributions/"+contributionId+"/return", "operator-token", "POST", { reason: "退回測試" });
  assert.equal(response.status, 200);
  assert.equal(raw.prepare("SELECT status FROM contributions WHERE id=?").get(contributionId).status, "returned");

  raw.exec(`CREATE TRIGGER reject_contribution_delete_audit BEFORE INSERT ON audit_logs
    WHEN NEW.action='contribution_deleted'
    BEGIN SELECT RAISE(ABORT, 'simulated contribution delete audit failure'); END;`);
  response = await call("/api/contributions/"+contributionId, "operator-token", "DELETE");
  assert.ok(response.status >= 500);
  assert.ok(raw.prepare("SELECT id FROM contributions WHERE id=?").get(contributionId));
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM contribution_reviews WHERE contribution_id=?").get(contributionId).n, 1);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM contribution_history WHERE contribution_id=?").get(contributionId).n, 1);
  raw.exec("DROP TRIGGER reject_contribution_delete_audit");
  response = await call("/api/contributions/"+contributionId, "operator-token", "DELETE");
  assert.equal(response.status, 200);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM contributions WHERE id=?").get(contributionId).n, 0);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM contribution_reviews WHERE contribution_id=?").get(contributionId).n, 0);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM contribution_history WHERE contribution_id=?").get(contributionId).n, 0);
  console.log("PASS：貢獻編輯、審核、退回及刪除均與審計原子提交，失敗完整回滾");

  // 有效租約存在時，第二個同步請求必須被拒絕，不能呼叫 Discord API。
  raw.prepare("UPDATE staff_sync_state SET status='running', lease_token='active-lease', lease_expires_at=? WHERE id='guild'").run(nowSec + 120);
  let discordFetchCalls = 0;
  globalThis.fetch = async () => { discordFetchCalls++; return Response.json([]); };
  response = await call("/api/staff/sync", "operator-token", "POST", {});
  assert.equal(response.status, 200);
  assert.equal((await response.json()).sync.status, "busy");
  assert.equal(discordFetchCalls, 0);
  console.log("PASS：有效同步租約阻止重複執行");

  // 模擬租約已逾時：下一次同步可接管並恢復；Discord 故障時保留錯誤並釋放租約。
  raw.prepare("UPDATE staff_sync_state SET lease_token='expired-lease', lease_expires_at=?, status='running' WHERE id='guild'").run(nowSec - 10);
  globalThis.fetch = async () => {
    throw new Error("simulated Discord outage");
  };
  response = await call("/api/staff/sync", "operator-token", "POST", {});
  assert.ok(response.status >= 500);
  assert.equal(raw.prepare("SELECT status FROM staff_sync_state WHERE id='guild'").get().status, "running");
  assert.equal(raw.prepare("SELECT lease_token FROM staff_sync_state WHERE id='guild'").get().lease_token, null);
  assert.match(raw.prepare("SELECT last_error FROM staff_sync_state WHERE id='guild'").get().last_error, /simulated Discord outage/);
  assert.equal(raw.prepare("SELECT status FROM staff WHERE discord_id='400000000000000099'").get().status, "active");
  console.log("PASS：Discord 暫時故障時保留同步進度且不會誤停用職員");

  let page = 0;
  globalThis.fetch = async url => {
    const parsed = new URL(String(url));
    assert.equal(parsed.pathname, "/api/v10/guilds/982514140943896656/members");
    assert.equal(parsed.searchParams.get("limit"), "1000");
    if (page++ === 0) {
      const members = Array.from({ length: 1000 }, (_, index) => ({
        user: { id: index === 0 ? users[0].id : String(500000000000000000n + BigInt(index - 1)), username: `member${index}`, global_name: null, avatar: null },
        nick: null,
        roles: index === 0 ? [roles.operator] : index === 1 ? [roles.moderator] : []
      }));
      return Response.json(members);
    }
    assert.ok(parsed.searchParams.get("after"));
    return Response.json([]);
  };
  response = await call("/api/staff/sync", "operator-token", "POST", {});
  assert.equal(response.status, 200);
  let sync = await response.json();
  assert.equal(sync.sync.status, "running");
  assert.equal(raw.prepare("SELECT status FROM staff WHERE discord_id='400000000000000099'").get().status, "active");
  response = await call("/api/staff/sync", "operator-token", "POST", {});
  assert.equal(response.status, 200);
  sync = await response.json();
  assert.equal(sync.sync.status, "completed");
  assert.equal(raw.prepare("SELECT status FROM staff WHERE discord_id='500000000000000000'").get().status, "active");
  assert.equal(raw.prepare("SELECT status FROM staff WHERE discord_id=?").get(users[0].id).status, "active");
  assert.equal(raw.prepare("SELECT status FROM staff WHERE discord_id='400000000000000099'").get().status, "inactive");
  console.log("PASS：Discord 同步分頁執行，未完成整輪掃描前不會停用舊職員");

  raw.prepare(`INSERT INTO contributions (staff_discord_id,category,description,points,created_by,created_at,status)
    VALUES ('500000000000000000','測試','有效分數',10,?,?,'active')`).run(users[0].id, now);
  raw.prepare(`INSERT INTO contributions (staff_discord_id,category,description,points,created_by,created_at,status)
    VALUES ('500000000000000000','測試','已作廢分數',-3,?,?,'returned')`).run(users[0].id, now);
  response = await call("/api/staff", "operator-token");
  assert.equal(response.status, 200);
  const staffData = await response.json();
  const syncedStaff = staffData.staff.find(item => item.discordId === "500000000000000000");
  assert.equal(syncedStaff.contributionTotal, 10);
  console.log("PASS：工作人員名冊只計算有效貢獻分數");

  const suggestionCountBefore = raw.prepare("SELECT COUNT(*) AS n FROM suggestions").get().n;
  raw.exec(`CREATE TRIGGER reject_suggestion_create_audit BEFORE INSERT ON audit_logs
    WHEN NEW.action='suggestion_created'
    BEGIN SELECT RAISE(ABORT, 'simulated suggestion create audit failure'); END;`);
  response = await call("/api/suggestions", "operator-token", "POST", { title: "建立原子測試", description: "審計失敗必須回滾" });
  assert.ok(response.status >= 500);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM suggestions").get().n, suggestionCountBefore);
  raw.exec("DROP TRIGGER reject_suggestion_create_audit");

  response = await call("/api/suggestions", "operator-token", "POST", { title: "建議原子測試", description: "建立、修改及刪除均應與審計一致" });
  assert.equal(response.status, 201);
  const suggestionId = (await response.json()).suggestionId;
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action='suggestion_created' AND details LIKE '%建議原子測試%' AND target_discord_id=?").get(String(suggestionId)).n, 1);

  raw.prepare("UPDATE suggestions SET status='revision_requested' WHERE id=?").run(suggestionId);
  raw.exec(`CREATE TRIGGER reject_suggestion_revise_audit BEFORE INSERT ON audit_logs
    WHEN NEW.action='suggestion_revised'
    BEGIN SELECT RAISE(ABORT, 'simulated suggestion revise audit failure'); END;`);
  response = await call(`/api/suggestions/${suggestionId}/revise`, "operator-token", "POST", { title: "修改後標題", description: "修改後內容" });
  assert.ok(response.status >= 500);
  const unchangedSuggestion = raw.prepare("SELECT status,title FROM suggestions WHERE id=?").get(suggestionId);
  assert.equal(unchangedSuggestion.status, "revision_requested");
  assert.equal(unchangedSuggestion.title, "建議原子測試");
  raw.exec("DROP TRIGGER reject_suggestion_revise_audit");
  response = await call(`/api/suggestions/${suggestionId}/revise`, "operator-token", "POST", { title: "修改後標題", description: "修改後內容" });
  assert.equal(response.status, 200);
  assert.equal(raw.prepare("SELECT status,title FROM suggestions WHERE id=?").get(suggestionId).status, "pending");
  assert.equal(raw.prepare("SELECT title FROM suggestions WHERE id=?").get(suggestionId).title, "修改後標題");
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action='suggestion_revised' AND target_discord_id=?").get(String(suggestionId)).n, 1);

  raw.exec(`CREATE TRIGGER reject_suggestion_delete_audit BEFORE INSERT ON audit_logs
    WHEN NEW.action='suggestion_deleted'
    BEGIN SELECT RAISE(ABORT, 'simulated suggestion delete audit failure'); END;`);
  response = await call(`/api/suggestions/${suggestionId}`, "operator-token", "DELETE");
  assert.ok(response.status >= 500);
  assert.equal(raw.prepare("SELECT is_deleted FROM suggestions WHERE id=?").get(suggestionId).is_deleted, 0);
  raw.exec("DROP TRIGGER reject_suggestion_delete_audit");
  response = await call(`/api/suggestions/${suggestionId}`, "operator-token", "DELETE");
  assert.equal(response.status, 200);
  assert.equal(raw.prepare("SELECT is_deleted FROM suggestions WHERE id=?").get(suggestionId).is_deleted, 1);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action='suggestion_deleted' AND target_discord_id=?").get(String(suggestionId)).n, 1);
  console.log("PASS：建議建立、修改及刪除均與審計原子提交；審計失敗會完整回滾");

  const pollCountBefore = raw.prepare("SELECT COUNT(*) AS n FROM polls").get().n;
  raw.exec(`CREATE TRIGGER reject_poll_create_audit BEFORE INSERT ON audit_logs
    WHEN NEW.action='poll_created'
    BEGIN SELECT RAISE(ABORT, 'simulated poll create audit failure'); END;`);
  response = await call("/api/polls", "operator-token", "POST", { title: "建立回滾測試", description: "測試", options: ["是", "否"] });
  assert.ok(response.status >= 500);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM polls").get().n, pollCountBefore);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM poll_options").get().n, 0);
  raw.exec("DROP TRIGGER reject_poll_create_audit");

  response = await call("/api/polls", "operator-token", "POST", { title: "投票原子測試", description: "建立、投票及刪除均應與審計一致", options: ["是", "否"] });
  assert.equal(response.status, 201);
  const pollId = (await response.json()).pollId;
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM poll_options WHERE poll_id=?").get(pollId).n, 2);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action='poll_created' AND target_discord_id=?").get(String(pollId)).n, 1);
  raw.prepare("UPDATE polls SET status='open' WHERE id=?").run(pollId);
  const optionId = raw.prepare("SELECT id FROM poll_options WHERE poll_id=? ORDER BY id LIMIT 1").get(pollId).id;

  raw.exec(`CREATE TRIGGER reject_poll_vote_audit BEFORE INSERT ON audit_logs
    WHEN NEW.action='poll_voted'
    BEGIN SELECT RAISE(ABORT, 'simulated poll vote audit failure'); END;`);
  response = await call(`/api/polls/${pollId}/vote`, "operator-token", "POST", { optionId });
  assert.ok(response.status >= 500);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM votes WHERE poll_id=?").get(pollId).n, 0);
  raw.exec("DROP TRIGGER reject_poll_vote_audit");
  response = await call(`/api/polls/${pollId}/vote`, "operator-token", "POST", { optionId });
  assert.equal(response.status, 200);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM votes WHERE poll_id=?").get(pollId).n, 1);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action='poll_voted' AND target_discord_id IS NULL AND details LIKE ?").get(`%${pollId}%`).n, 1);
  response = await call(`/api/polls/${pollId}/vote`, "operator-token", "POST", { optionId });
  assert.equal(response.status, 409);

  raw.exec(`CREATE TRIGGER reject_poll_delete_audit BEFORE INSERT ON audit_logs
    WHEN NEW.action='poll_deleted'
    BEGIN SELECT RAISE(ABORT, 'simulated poll delete audit failure'); END;`);
  response = await call(`/api/polls/${pollId}`, "operator-token", "DELETE");
  assert.ok(response.status >= 500);
  assert.equal(raw.prepare("SELECT is_deleted FROM polls WHERE id=?").get(pollId).is_deleted, 0);
  raw.exec("DROP TRIGGER reject_poll_delete_audit");
  response = await call(`/api/polls/${pollId}`, "operator-token", "DELETE");
  assert.equal(response.status, 200);
  assert.equal(raw.prepare("SELECT is_deleted FROM polls WHERE id=?").get(pollId).is_deleted, 1);
  console.log("PASS：投票建立、選項、投票及軟刪除均與審計原子提交；失敗回滾且禁止重複投票");

  response = await call("/api/ops/sessions/" + users[1].id + "/revoke", "operator-token", "POST", {});
  assert.equal(response.status, 200);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM sessions WHERE discord_id=?").get(users[1].id).n, 0);
  console.log("PASS：營運方可撤銷指定工作人員的所有登入");

  // Discord 明確回報 Unknown Member 時，停用帳戶與撤銷所有裝置 Session 必須原子完成。
  const removedMemberId = "400000000000000099";
  raw.prepare("UPDATE staff SET status='active', roles_checked_at=0, roles_verified_at=? WHERE discord_id=?").run(nowSec, removedMemberId);
  const removedMemberToken = "removed-member-token";
  raw.prepare("INSERT INTO sessions(token_hash,discord_id,expires_at,last_seen_at) VALUES(?,?,?,?)")
    .run(await hash(removedMemberToken), removedMemberId, expiry, nowSec);
  globalThis.fetch = async () => new Response(JSON.stringify({ code: 10007 }), {
    status: 404, headers: { "content-type": "application/json" }
  });
  response = await call("/api/me", removedMemberToken);
  assert.equal(response.status, 401);
  assert.equal(raw.prepare("SELECT status FROM staff WHERE discord_id=?").get(removedMemberId).status, "inactive");
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM sessions WHERE discord_id=?").get(removedMemberId).n, 0);
  globalThis.fetch = originalFetch;
  console.log("PASS：Discord 成員已離群時，停用帳戶及撤銷所有 Session 原子完成");
} finally {
  globalThis.fetch = originalFetch;
  raw.close();
}
