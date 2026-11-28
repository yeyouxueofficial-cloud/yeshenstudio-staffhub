import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import app from "../src/index.js";

const raw = new DatabaseSync(":memory:");
raw.exec("PRAGMA foreign_keys = ON");
raw.exec(readFileSync("schema.sql", "utf8"));
raw.exec(readFileSync("migrations/0002_v02.sql", "utf8"));
raw.exec(readFileSync("migrations/0003_role_refresh.sql", "utf8"));
raw.exec(readFileSync("migrations/0004_v03_core.sql", "utf8"));
raw.exec(readFileSync("migrations/0005_v04_audit_presence.sql", "utf8"));
raw.exec(readFileSync("migrations/0006_v032_presence_privacy.sql", "utf8"));
raw.exec(readFileSync("migrations/0007_v035_visitor_tracking.sql", "utf8"));
raw.exec(readFileSync("migrations/0008_v038_session_security.sql", "utf8"));
raw.exec(readFileSync("migrations/0009_v0314_log_indexes.sql", "utf8"));
raw.exec(readFileSync("migrations/0010_v044_staff_sync_lease.sql", "utf8"));
raw.exec(readFileSync("migrations/0011_v0414_role_verification.sql", "utf8"));
raw.exec(readFileSync("migrations/0012_v0415_force_legacy_role_recheck.sql", "utf8"));

const db = {
  async batch(statements) {
    raw.exec("BEGIN");
    try {
      const results = statements.map(item => {
        const result = raw.prepare(item._sql).run(...item._args);
        return { success: true, meta: { changes: Number(result.changes), last_row_id: Number(result.lastInsertRowid || 0) } };
      });
      raw.exec("COMMIT");
      return results;
    } catch (error) {
      raw.exec("ROLLBACK");
      throw error;
    }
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
            return { success: true, meta: { changes: Number(result.changes) } };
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

const ROLE = {
  operator: "1132601307006517360",
  council: "1559400878317519184",
  supervisor: "1558431419405959289",
  admin: "1063490366222893066",
  moderator: "1133269378310361168",
  patrol: "1159793180615643156"
};

const ROLE_MAP_JSON = JSON.stringify({
  [ROLE.operator]: { title: "營運方", rank: 600, canManage: true },
  [ROLE.council]: { title: "理事會", rank: 500, canManage: true },
  [ROLE.supervisor]: { title: "監督員", rank: 400, canManage: true },
  [ROLE.admin]: { title: "管理員", rank: 300, canManage: true },
  [ROLE.moderator]: { title: "版主", rank: 200, canManage: true },
  [ROLE.patrol]: { title: "糾察", rank: 100, canManage: false }
});

const cases = [
  { name: "downgrade", id: "300000000000000001", token: "token-downgrade" },
  { name: "removed", id: "300000000000000002", token: "token-removed" },
  { name: "server-error", id: "300000000000000003", token: "token-server-error" },
  { name: "rate-limit", id: "300000000000000004", token: "token-rate-limit" },
  { name: "unknown-guild", id: "300000000000000005", token: "token-unknown-guild" },
  { name: "unknown-member", id: "300000000000000006", token: "token-unknown-member" },
  { name: "cooldown", id: "300000000000000007", token: "token-cooldown" },
  { name: "revoked-during-refresh", id: "300000000000000008", token: "token-revoked-during-refresh" },
  { name: "stale-role-response", id: "300000000000000009", token: "token-stale-role-response" }
];

async function hash(value) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value)
  );
  return [...new Uint8Array(digest)]
    .map(x => x.toString(16).padStart(2, "0"))
    .join("");
}

const now = new Date().toISOString();
const expiry = Math.floor(Date.now() / 1000) + 3600;
const checkedNow = Math.floor(Date.now() / 1000);

for (const item of cases) {
  raw.prepare(`
    INSERT INTO staff (
      discord_id, username, global_name, role_ids_json,
      role_title, rank, can_manage, status,
      first_seen_at, last_seen_at, roles_checked_at
    ) VALUES (?, ?, ?, ?, '管理員', 300, 1, 'active', ?, ?, 0)
  `).run(
    item.id,
    item.name,
    item.name,
    JSON.stringify([ROLE.admin]),
    now,
    now
  );

  raw.prepare(`
    INSERT INTO sessions(token_hash, discord_id, expires_at, last_seen_at)
    VALUES (?, ?, ?, ?)
  `).run(await hash(item.token), item.id, expiry, checkedNow);
}

raw.prepare("UPDATE staff SET roles_verified_at=?").run(checkedNow);

// 冷卻測試：預先設定為剛核對過
raw.prepare(
  "UPDATE staff SET roles_checked_at=? WHERE discord_id=?"
).run(checkedNow, cases[6].id);

const env = {
  DB: db,
  DISCORD_GUILD_ID: "982514140943896656",
  DISCORD_BOT_TOKEN: "fake-test-token",
  ROLE_MAP_JSON,
  ASSETS: {
    fetch: async () => new Response("Not found", { status: 404 })
  }
};

const originalFetch = globalThis.fetch;
const fetchCounts = new Map();

globalThis.fetch = async (url, options = {}) => {
  assert.ok(options.signal instanceof AbortSignal, "Discord role refresh must have a bounded timeout");
  assert.equal(options.signal.aborted, false);
  const match = String(url).match(/members\/(\d+)$/);
  if (!match) throw new Error("Unexpected fetch URL: " + url);

  const id = match[1];
  fetchCounts.set(id, (fetchCounts.get(id) || 0) + 1);

  if (id === cases[0].id) {
    return Response.json({
      roles: [ROLE.moderator],
      nick: "降職測試"
    });
  }

  if (id === cases[1].id) {
    return Response.json({ roles: [], nick: null });
  }

  if (id === cases[2].id) {
    return new Response("Server error", { status: 500 });
  }

  if (id === cases[3].id) {
    return new Response("Rate limited", { status: 429 });
  }

  if (id === cases[4].id) {
    return Response.json(
      { code: 50001, message: "Unknown Guild" },
      { status: 404 }
    );
  }

  if (id === cases[5].id) {
    return Response.json(
      { code: 10007, message: "Unknown Member" },
      { status: 404 }
    );
  }

  if (id === cases[7].id) {
    // 模擬 Discord 請求尚未完成時，營運方撤銷該使用者全部 Session。
    raw.prepare("DELETE FROM sessions WHERE discord_id=?").run(id);
    return Response.json({ roles: [ROLE.admin], nick: "已撤銷登入" });
  }

  if (id === cases[8].id) {
    // 模擬較新的同步已更新核對標記；較舊的 Discord 回應不得覆蓋新狀態。
    raw.prepare("UPDATE staff SET roles_checked_at=? WHERE discord_id=?")
      .run(Date.now() + 10000, id);
    return Response.json({ roles: [ROLE.moderator], nick: "過期回應" });
  }

  throw new Error("Unexpected test user");
};

async function call(item) {
  return app.fetch(
    new Request("https://example.test/api/me", {
      headers: { Cookie: "ng_session=" + item.token }
    }),
    env
  );
}

function staffRow(item) {
  return raw.prepare(
    "SELECT * FROM staff WHERE discord_id=?"
  ).get(item.id);
}

function sessionCount(item) {
  return raw.prepare(
    "SELECT COUNT(*) AS total FROM sessions WHERE discord_id=?"
  ).get(item.id).total;
}

try {
  console.log("===== Discord 身分組同步測試 =====");

  // 1. 降職：管理員變成版主
  let response = await call(cases[0]);
  assert.equal(response.status, 200);

  let data = await response.json();
  assert.equal(data.staff.roleTitle, "版主");
  assert.equal(data.permissions.includes("staff.manage"), false);
  assert.equal(data.permissions.includes("staff.update_basic"), true);
  console.log("PASS：降職後權限跟隨新版身分組");

  // 2. 沒有任何授權職位
  response = await call(cases[1]);
  assert.equal(response.status, 401);
  assert.equal(staffRow(cases[1]).status, "inactive");
  assert.equal(sessionCount(cases[1]), 0);
  console.log("PASS：失去全部授權職位後停用帳戶及撤銷 Session");

  // 3. Discord 500：保留舊權限
  response = await call(cases[2]);
  assert.equal(response.status, 200);
  assert.equal(staffRow(cases[2]).status, "active");
  assert.equal(staffRow(cases[2]).rank, 300);
  assert.equal(sessionCount(cases[2]), 1);
  console.log("PASS：Discord 500 不會錯誤撤權");

  // 4. Discord 429：保留舊權限
  response = await call(cases[3]);
  assert.equal(response.status, 200);
  assert.equal(staffRow(cases[3]).status, "active");
  assert.equal(sessionCount(cases[3]), 1);
  console.log("PASS：Discord 429 不會錯誤撤權");

  // 5. 非 Unknown Member 的 404
  response = await call(cases[4]);
  assert.equal(response.status, 200);
  assert.equal(staffRow(cases[4]).status, "active");
  assert.equal(sessionCount(cases[4]), 1);
  console.log("PASS：其他 404 不會錯誤停用帳戶");

  // 6. Discord 明確確認 Unknown Member
  response = await call(cases[5]);
  assert.equal(response.status, 401);
  assert.equal(staffRow(cases[5]).status, "inactive");
  assert.equal(sessionCount(cases[5]), 0);
  console.log("PASS：Unknown Member 會停用帳戶及撤銷 Session");

  // 7. 五分鐘內不重複核對
  response = await call(cases[6]);
  assert.equal(response.status, 200);
  assert.equal(fetchCounts.get(cases[6].id) || 0, 0);
  console.log("PASS：五分鐘內不重複呼叫 Discord");

  // Session 在 Discord 核實期間被撤銷，不可再完成該 API 請求。
  response = await call(cases[7]);
  assert.equal(response.status, 401);
  assert.equal(sessionCount(cases[7]), 0);
  console.log("PASS：Discord 核實途中撤銷 Session，請求完成前再次驗證並拒絕存取");

  // 舊的 Discord 回應不能覆蓋較新的身分組同步狀態。
  response = await call(cases[8]);
  assert.equal(response.status, 401);
  assert.equal(staffRow(cases[8]).status, "active");
  assert.equal(staffRow(cases[8]).rank, 300);
  assert.ok(staffRow(cases[8]).roles_checked_at > 1000000000000);
  assert.equal(sessionCount(cases[8]), 1);
  assert.equal(fetchCounts.get(cases[8].id), 1);
  console.log("PASS：舊核實回應失效時拒絕該次請求，且每次 API 請求只核實一次");

  console.log("\n全部 Discord 身分組同步測試通過！");
} catch (error) {
  console.error("\n測試失敗：", error);
  process.exitCode = 1;
} finally {
  globalThis.fetch = originalFetch;
  raw.close();
}
