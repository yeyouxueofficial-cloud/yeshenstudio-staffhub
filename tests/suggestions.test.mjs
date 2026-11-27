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
raw.exec(readFileSync("migrations/0016_v0534_intern_role.sql", "utf8"));

let suggestionReadBarrierId = null;
let suggestionReadBarrierCount = 0;
let releaseSuggestionReadBarrier = null;
let suggestionReadBarrierPromise = null;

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
          first: async () => {
            const row = statement.get(...args) || null;
            if (suggestionReadBarrierId !== null &&
                sql.includes("SELECT * FROM suggestions WHERE id=? AND is_deleted=0") &&
                Number(args[0]) === suggestionReadBarrierId) {
              suggestionReadBarrierCount++;
              if (suggestionReadBarrierCount === 2) releaseSuggestionReadBarrier();
              await suggestionReadBarrierPromise;
            }
            return row;
          },
          all: async () => ({ results: statement.all(...args) }),
          run: async () => {
            const result = statement.run(...args);
            return {
              success: true,
              meta: {
                changes: Number(result.changes),
                last_row_id: Number(result.lastInsertRowid || 0)
              }
            };
          }
        };
      },
      first: async () => raw.prepare(sql).get() || null,
      all: async () => ({ results: raw.prepare(sql).all() }),
      run: async () => {
        const result = raw.prepare(sql).run();
        return {
          success: true,
          meta: {
            changes: Number(result.changes),
            last_row_id: Number(result.lastInsertRowid || 0)
          }
        };
      }
    };
  }
};

const roles = {
  operator: "1132601307006517360",
  council: "1559400878317519184",
  supervisor: "1558431419405959289",
  patrol: "1159793180615643156",
  team: "1514640635703984278",
  intern: "1116738865055682722"
};

const users = {
  operator: "300000000000000001",
  council: "300000000000000002",
  supervisor: "300000000000000003",
  patrol: "300000000000000004",
  team: "300000000000000005",
  intern: "300000000000000006"
};

const tokens = Object.fromEntries(
  Object.keys(users).map(name => [name, `suggestion-test-${name}`])
);

async function hash(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map(x => x.toString(16).padStart(2, "0"))
    .join("");
}

const now = new Date().toISOString();
const checkedAt = Math.floor(Date.now() / 1000);
const expiry = checkedAt + 3600;

for (const name of Object.keys(users)) {
  raw.prepare(`
    INSERT INTO staff (
      discord_id, username, global_name, role_ids_json,
      role_title, rank, can_manage, status,
      first_seen_at, last_seen_at
    )
    VALUES (?, ?, ?, ?, ?, ?, 0, 'active', ?, ?)
  `).run(
    users[name], name, name, JSON.stringify([roles[name]]),
    name, 100, now, now
  );

  raw.prepare(`
    INSERT INTO sessions(token_hash, discord_id, expires_at, last_seen_at)
    VALUES (?, ?, ?, ?)
  `).run(await hash(tokens[name]), users[name], expiry, checkedAt);
}

raw.prepare("UPDATE staff SET roles_checked_at=?, roles_verified_at=?").run(checkedAt, checkedAt);

const env = {
  DB: db,
  ASSETS: {
    fetch: async () => new Response("Not found", { status: 404 })
  }
};

async function call(path, token, method = "GET", body) {
  const request = new Request(`https://example.test${path}`, {
    method,
    headers: {
        Origin: "https://example.test",
      
      Cookie: `ng_session=${token}`,
      ...(body ? { "content-type": "application/json" } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  return app.fetch(request, env);
}

async function json(response) {
  return response.json();
}

async function createSuggestion(token, title = "測試建議") {
  const response = await call("/api/suggestions", token, "POST", {
    title,
    description: "這是一項用於測試的建議內容。"
  });
  assert.equal(response.status, 201);
  return (await json(response)).suggestionId;
}

try {
  console.log("===== 建議及審批 API 測試 =====");

  // 1. 糾察可以提交建議
  let response = await call("/api/suggestions", tokens.patrol, "POST", {
    title: "改善伺服器秩序",
    description: "建議增加巡查安排。"
  });
  assert.equal(response.status, 201);
  const first = await json(response);
  assert.ok(first.suggestionId > 0);
  const suggestionId = first.suggestionId;
  console.log("PASS：糾察可以提交建議");

  // 2. 管理團隊標記可以提交建議
  response = await call("/api/suggestions", tokens.team, "POST", {
    title: "管理團隊測試建議",
    description: "所有工作人員均可提交。"
  });
  assert.equal(response.status, 201);
  console.log("PASS：管理團隊標記可以提交建議");

  // 沒有 suggestions.view 的提交者只可查看自己提交的建議。
  response = await call("/api/suggestions", tokens.patrol);
  assert.equal(response.status, 200);
  let list = await json(response);
  assert.equal(list.suggestions.length, 1);
  assert.equal(list.suggestions[0].id, suggestionId);
  console.log("PASS：糾察只可查看自己的建議");

  // 有查看權限的實習身分一旦被撤銷查看權，列表及詳情 API 均須拒絕。
  const internSuggestionViewGrant = raw.prepare("SELECT granted FROM role_permissions WHERE role_id=? AND permission=?").get(roles.intern, "suggestions.view")?.granted;
  assert.equal(Number(internSuggestionViewGrant), 1, "測試前實習角色應具有建議查看權");
  raw.prepare("UPDATE role_permissions SET granted=? WHERE role_id=? AND permission=?").run(0, roles.intern, "suggestions.view");
  response = await call("/api/suggestions", tokens.intern);
  assert.equal(response.status, 403, "沒有 suggestions.view 或 suggestions.create 不可讀取列表");
  response = await call("/api/suggestions/" + suggestionId, tokens.intern);
  assert.equal(response.status, 403, "沒有查看權及提交權不可讀取詳情");
  raw.prepare("UPDATE role_permissions SET granted=? WHERE role_id=? AND permission=?").run(internSuggestionViewGrant, roles.intern, "suggestions.view");

  // 4. 提交者可以查看自己建議的詳情
  response = await call(`/api/suggestions/${suggestionId}`, tokens.patrol);
  assert.equal(response.status, 200);
  let detail = await json(response);
  assert.equal(detail.suggestion.status, "pending");
  console.log("PASS：提交者可以查看自己的建議詳情");

  // 5. 其他提交者不得查看別人的建議；具查看權的監督員可以。
  const anotherId = await createSuggestion(tokens.council, "理事會自己的建議");
  response = await call(`/api/suggestions/${anotherId}`, tokens.patrol);
  assert.equal(response.status, 403);
  response = await call(`/api/suggestions/${anotherId}`, tokens.supervisor);
  assert.equal(response.status, 200);
  console.log("PASS：建議詳情依查看權限及提交者歸屬限制");

  // 6. 監督員可以查看全部建議
  response = await call("/api/suggestions", tokens.supervisor);
  assert.equal(response.status, 200);
  list = await json(response);
  assert.equal(list.suggestions.length, 3);
  console.log("PASS：監督員可以查看全部建議");

  // 7. 監督員不能審批
  response = await call(
    `/api/suggestions/${suggestionId}/review`,
    tokens.supervisor,
    "POST",
    { decision: "approved", comment: "不應獲准" }
  );
  assert.equal(response.status, 403);
  console.log("PASS：監督員不能代替理事會審批");

  // 8. 糾察不能審批
  response = await call(
    `/api/suggestions/${suggestionId}/review`,
    tokens.patrol,
    "POST",
    { decision: "approved" }
  );
  assert.equal(response.status, 403);
  console.log("PASS：糾察不能審批");

  // 9. 理事會要求修改
  response = await call(
    `/api/suggestions/${suggestionId}/review`,
    tokens.council,
    "POST",
    {
      decision: "revision_requested",
      comment: "請補充具體執行方法。"
    }
  );
  assert.equal(response.status, 200);
  assert.equal((await json(response)).status, "revision_requested");
  console.log("PASS：理事會可以要求提交者修改");

  // 10. 審批歷史有完整記錄
  response = await call(`/api/suggestions/${suggestionId}`, tokens.patrol);
  detail = await json(response);
  assert.equal(detail.reviews.length, 1);
  assert.equal(detail.reviews[0].decision, "revision_requested");
  console.log("PASS：審批歷史正確保存");

  // 撤銷提交權後，即使是原提交者也不可繞過權限直接修訂。
  const patrolSuggestionCreateGrant = raw.prepare("SELECT granted FROM role_permissions WHERE role_id=? AND permission=?").get(roles.patrol, "suggestions.create")?.granted;
  assert.equal(Number(patrolSuggestionCreateGrant), 1, "測試前糾察角色應具有建議提交權");
  raw.prepare("UPDATE role_permissions SET granted=? WHERE role_id=? AND permission=?").run(0, roles.patrol, "suggestions.create");
  response = await call("/api/suggestions/" + suggestionId + "/revise", tokens.patrol, "POST", {
    title: "權限撤銷後不可修訂", description: "此請求應遭拒絕。"
  });
  assert.equal(response.status, 403, "沒有 suggestions.create 不可修訂建議");
  raw.prepare("UPDATE role_permissions SET granted=? WHERE role_id=? AND permission=?").run(patrolSuggestionCreateGrant, roles.patrol, "suggestions.create");

  // 11. 提交者修改後重新提交
  response = await call(
    `/api/suggestions/${suggestionId}/revise`,
    tokens.patrol,
    "POST",
    {
      title: "改善伺服器秩序（修訂版）",
      description: "加入每週巡查時間表及負責人安排。"
    }
  );
  assert.equal(response.status, 200);
  assert.equal((await json(response)).status, "pending");
  console.log("PASS：提交者可以修改並重新提交");

  // 12. 其他人不能代替提交者修改
  response = await call(
    `/api/suggestions/${suggestionId}/revise`,
    tokens.council,
    "POST",
    {
      title: "冒名修改",
      description: "不應成功"
    }
  );
  assert.equal(response.status, 403);
  console.log("PASS：只有原提交者可以修改");

  // 13. 理事會正式批准
  response = await call(
    `/api/suggestions/${suggestionId}/review`,
    tokens.council,
    "POST",
    {
      decision: "approved",
      comment: "修訂內容符合要求，批准。"
    }
  );
  assert.equal(response.status, 200);
  console.log("PASS：理事會可以批准建議");

  // 14. 已批准建議不能再次審批
  response = await call(
    `/api/suggestions/${suggestionId}/review`,
    tokens.council,
    "POST",
    { decision: "rejected" }
  );
  assert.equal(response.status, 409);
  console.log("PASS：已完成審批的建議不能重複審批");

  // 15. 不能審批自己提交的建議
  response = await call(
    `/api/suggestions/${anotherId}/review`,
    tokens.council,
    "POST",
    { decision: "approved" }
  );
  assert.equal(response.status, 403);
  console.log("PASS：提交者不能審批自己的建議");

  // 16. 非法審批決定會被拒絕
  const thirdId = await createSuggestion(tokens.patrol, "第三項測試建議");
  response = await call(
    `/api/suggestions/${thirdId}/review`,
    tokens.operator,
    "POST",
    { decision: "unknown" }
  );
  assert.equal(response.status, 400);
  console.log("PASS：拒絕不支援的審批決定");

  // 17. 審批資料及審計紀錄必須原子提交
  const rollbackSuggestionId = thirdId;
  raw.exec(`
    CREATE TRIGGER fail_suggestion_audit
    BEFORE INSERT ON audit_logs
    WHEN NEW.action='suggestion_reviewed'
    BEGIN SELECT RAISE(ABORT, 'forced audit failure'); END;
  `);
  response = await call(
    `/api/suggestions/${rollbackSuggestionId}/review`,
    tokens.council,
    "POST",
    { decision: "approved", comment: "模擬審計寫入失敗" }
  );
  assert.equal(response.status, 500);
  assert.equal(raw.prepare("SELECT status FROM suggestions WHERE id=?").get(rollbackSuggestionId).status, "pending");
  assert.equal(raw.prepare("SELECT COUNT(*) AS total FROM suggestion_reviews WHERE suggestion_id=?").get(rollbackSuggestionId).total, 0);
  raw.exec("DROP TRIGGER fail_suggestion_audit");
  console.log("PASS：審計寫入失敗時，建議狀態及審批歷史一併回滾");

  response = await call(
    `/api/suggestions/${rollbackSuggestionId}/review`,
    tokens.council,
    "POST",
    { decision: "approved", comment: "原子交易成功" }
  );
  assert.equal(response.status, 200);
  assert.equal(raw.prepare("SELECT status FROM suggestions WHERE id=?").get(rollbackSuggestionId).status, "approved");

  // 18. 核對審批紀錄及審計紀錄
  const reviewCount = raw.prepare(
    "SELECT COUNT(*) AS total FROM suggestion_reviews WHERE suggestion_id=?"
  ).get(suggestionId).total;
  assert.equal(reviewCount, 2);

  const auditCount = raw.prepare(
    "SELECT COUNT(*) AS total FROM audit_logs WHERE action LIKE 'suggestion_%'"
  ).get().total;
  assert.ok(auditCount >= 4);
  console.log("PASS：審批歷史及審計紀錄均已保存");

  // 19. 兩名審批者同時處理同一建議：只允許一個決定及一組審計紀錄成功。
  const concurrentSuggestionId = await createSuggestion(tokens.patrol, "並行審批安全測試");
  suggestionReadBarrierId = concurrentSuggestionId;
  suggestionReadBarrierCount = 0;
  suggestionReadBarrierPromise = new Promise(resolve => { releaseSuggestionReadBarrier = resolve; });
  const OriginalDate = globalThis.Date;
  const fixedNow = OriginalDate.now();
  globalThis.Date = class extends OriginalDate {
    constructor(...args) { super(...(args.length ? args : [fixedNow])); }
    static now() { return fixedNow; }
  };
  let concurrentReviews;
  try {
    concurrentReviews = await Promise.all([
      call(`/api/suggestions/${concurrentSuggestionId}/review`, tokens.council, "POST", {
        decision: "approved", comment: "並行審批測試"
      }),
      call(`/api/suggestions/${concurrentSuggestionId}/review`, tokens.operator, "POST", {
        decision: "approved", comment: "並行審批測試"
      })
    ]);
  } finally {
    globalThis.Date = OriginalDate;
    suggestionReadBarrierId = null;
    suggestionReadBarrierPromise = null;
    releaseSuggestionReadBarrier = null;
  }
  assert.deepEqual(concurrentReviews.map(item => item.status).sort((a,b) => a-b), [200,409]);
  assert.equal(raw.prepare("SELECT status FROM suggestions WHERE id=?").get(concurrentSuggestionId).status, "approved");
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM suggestion_reviews WHERE suggestion_id=?").get(concurrentSuggestionId).n, 1);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action='suggestion_reviewed' AND target_discord_id=?").get(String(concurrentSuggestionId)).n, 1);
  console.log("PASS：並行審批只產生一筆審批歷史及一筆審計紀錄");

  // 18. 建議列表搜尋、狀態篩選及伺服器端分頁
  const listMarker = "suggestion-pagination-marker";
  for (let i = 0; i < 23; i++) {
    raw.prepare(`
      INSERT INTO suggestions(title,description,status,submitted_by,created_at,updated_at)
      VALUES(?,?,?,?,?,?)
    `).run(`${listMarker} ${i}`, "pagination content", i % 2 ? "approved" : "pending", users.patrol, now, now);
  }
  response = await call("/api/suggestions?q=suggestion-pagination-marker&status=pending&page=1", tokens.patrol);
  let pageData = await json(response);
  assert.equal(pageData.suggestions.length, 12);
  assert.equal(pageData.pagination.total, 12);
  response = await call("/api/suggestions?q=suggestion-pagination-marker&page=2", tokens.patrol);
  pageData = await json(response);
  assert.equal(pageData.suggestions.length, 3);
  assert.equal(pageData.pagination.page, 2);
  assert.equal(pageData.pagination.total, 23);
  response = await call("/api/suggestions?q=no-such-suggestion-marker", tokens.patrol);
  pageData = await json(response);
  assert.equal(pageData.pagination.total, 0);
  raw.prepare("DELETE FROM suggestions WHERE title LIKE ?").run(listMarker + " %");
  console.log("PASS：建議中心支援搜尋、狀態篩選及伺服器端分頁");

  console.log("\n全部建議及審批 API 測試通過！");
} catch (error) {
  console.error("\n建議 API 測試失敗：", error);
  process.exitCode = 1;
} finally {
  raw.close();
}
