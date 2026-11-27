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

let pollDetailReadQueryCount = 0;
let pollReadBarrierId = null;
let pollReadBarrierCount = 0;
let releasePollReadBarrier = null;
let pollReadBarrierPromise = null;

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
    if (sql.includes("FROM polls p") && sql.includes("LEFT JOIN poll_options o") && sql.includes("LEFT JOIN votes v")) {
      pollDetailReadQueryCount++;
    }
    return {
      bind(...args) {
        const statement = raw.prepare(sql);
        return {
          _sql: sql,
          _args: args,
          first: async () => {
            const row = statement.get(...args) || null;
            if (pollReadBarrierId !== null &&
                sql.includes("SELECT * FROM polls WHERE id=? AND is_deleted=0") &&
                Number(args[0]) === pollReadBarrierId) {
              pollReadBarrierCount++;
              if (pollReadBarrierCount === 2) releasePollReadBarrier();
              await pollReadBarrierPromise;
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
  patrol: "1159793180615643156",
  team: "1514640635703984278"
};

const users = {
  operator: "300000000000000001",
  patrol: "300000000000000002",
  team: "300000000000000003"
};

const tokens = {
  operator: "poll-test-operator",
  patrol: "poll-test-patrol",
  team: "poll-test-team"
};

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
    users[name],
    name,
    name,
    JSON.stringify([roles[name]]),
    name,
    100,
    now,
    now
  );

  raw.prepare(`
    INSERT INTO sessions(token_hash, discord_id, expires_at, last_seen_at)
    VALUES (?, ?, ?, ?)
  `).run(await hash(tokens[name]), users[name], expiry, checkedAt);
}

raw.prepare(`
  UPDATE staff SET roles_checked_at=?, roles_verified_at=?
`).run(checkedAt, checkedAt);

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

try {
  console.log("===== 投票 API 測試 =====");

  // 1. 糾察可以建立投票
  let response = await call(
    "/api/polls",
    tokens.patrol,
    "POST",
    {
      title: "糾察建立的測試投票",
      options: ["選項 A", "選項 B"]
    }
  );
  assert.equal(response.status, 201);
  console.log("PASS：糾察可以建立投票");

  // 2. 管理團隊標記沒有 polls.view，不可讀取投票
  response = await call("/api/polls", tokens.team);
  assert.equal(response.status, 403);
  console.log("PASS：管理團隊標記不能繞過投票查看權限");

  // 3. 有權限的人建立投票
  response = await call(
    "/api/polls",
    tokens.operator,
    "POST",
    {
      title: "投票 API 測試",
      description: "第一項測試投票",
      options: ["選項 A", "選項 B"]
    }
  );

  assert.equal(response.status, 201);
  const created = await json(response);
  assert.ok(created.pollId > 0);
  const pollId = created.pollId;
  console.log("PASS：營運方可以建立投票");

  const patrolPollViewGrant = raw.prepare("SELECT granted FROM role_permissions WHERE role_id=? AND permission=?").get(roles.patrol, "polls.view")?.granted;
  assert.equal(Number(patrolPollViewGrant), 1, "測試前糾察角色應具有投票查看權");
  raw.prepare("UPDATE role_permissions SET granted=? WHERE role_id=? AND permission=?").run(0, roles.patrol, "polls.view");
  response = await call("/api/polls", tokens.patrol);
  assert.equal(response.status, 403, "沒有 polls.view 不可讀取投票列表");
  response = await call("/api/polls/" + pollId, tokens.patrol);
  assert.equal(response.status, 403, "沒有 polls.view 不可讀取投票詳情");
  raw.prepare("UPDATE role_permissions SET granted=? WHERE role_id=? AND permission=?").run(patrolPollViewGrant, roles.patrol, "polls.view");

  // 4. 糾察可以查看投票
  pollDetailReadQueryCount = 0;
  response = await call(
    `/api/polls/${pollId}`,
    tokens.patrol
  );
  assert.equal(response.status, 200);
  assert.equal(pollDetailReadQueryCount, 1, "投票詳情必須只執行一條整合 D1 查詢");
  let detail = await json(response);
  assert.equal(detail.poll.status, "draft");
  assert.equal(detail.options.length, 2);
  assert.equal(detail.totalVotes, 0);
  assert.equal(detail.myVote, null);
  const firstOptionId = detail.options[0].id;

  raw.prepare(`
    INSERT INTO polls(title,description,status,created_by,created_at,updated_at)
    VALUES('無選項詳情測試',NULL,'draft',?,?,?)
  `).run(users.operator, now, now);
  const emptyOptionsPollId = raw.prepare("SELECT id FROM polls WHERE title='無選項詳情測試'").get().id;
  response = await call(`/api/polls/${emptyOptionsPollId}`, tokens.patrol);
  assert.equal(response.status, 200, "沒有選項的草稿仍應可查看");
  const emptyOptionsDetail = await json(response);
  assert.equal(emptyOptionsDetail.options.length, 0);
  assert.equal(emptyOptionsDetail.totalVotes, 0);
  assert.equal(emptyOptionsDetail.myVote, null);
  raw.prepare("DELETE FROM polls WHERE id=?").run(emptyOptionsPollId);
  console.log("PASS：可以查看投票詳情及選項");

  // 5. 草稿狀態不能投票
  response = await call(
    `/api/polls/${pollId}/vote`,
    tokens.patrol,
    "POST",
    { optionId: firstOptionId }
  );
  assert.equal(response.status, 409);
  console.log("PASS：草稿投票不接受投票");

  // 6. 管理員開放投票
  response = await call(
    `/api/polls/${pollId}`,
    tokens.operator,
    "PATCH",
    { status: "open" }
  );
  assert.equal(response.status, 200);
  console.log("PASS：營運方可以開放投票");

  const patrolPollVoteGrant = raw.prepare("SELECT granted FROM role_permissions WHERE role_id=? AND permission=?").get(roles.patrol, "polls.vote")?.granted;
  assert.equal(Number(patrolPollVoteGrant), 1, "測試前糾察角色應具有投票權");
  raw.prepare("UPDATE role_permissions SET granted=? WHERE role_id=? AND permission=?").run(0, roles.patrol, "polls.vote");
  response = await call("/api/polls/" + pollId + "/vote", tokens.patrol, "POST", { optionId: firstOptionId });
  assert.equal(response.status, 403, "沒有 polls.vote 不可提交選票");
  raw.prepare("UPDATE role_permissions SET granted=? WHERE role_id=? AND permission=?").run(patrolPollVoteGrant, roles.patrol, "polls.vote");

  // 7. 糾察成功投票
  response = await call(
    `/api/polls/${pollId}/vote`,
    tokens.patrol,
    "POST",
    { optionId: firstOptionId }
  );
  assert.equal(response.status, 200);
  response = await call(`/api/polls/${pollId}`, tokens.patrol);
  assert.equal(response.status, 200);
  detail = await json(response);
  assert.equal(detail.totalVotes, 1);
  assert.equal(detail.myVote, firstOptionId);
  assert.equal(detail.options.reduce((sum, option) => sum + Number(option.votes), 0), 1);
  assert.ok(detail.options.every(option => !Object.hasOwn(option, "my_vote_option_id")));
  console.log("PASS：投票詳情同一查詢正確回傳各選項票數及本人選擇");

  // 8. 同一人不能重複投票
  response = await call(
    `/api/polls/${pollId}/vote`,
    tokens.patrol,
    "POST",
    { optionId: firstOptionId }
  );
  assert.equal(response.status, 409);
  console.log("PASS：同一人不能重複投票");

  // 9. 建立第二項投票，測試跨投票選項
  response = await call(
    "/api/polls",
    tokens.operator,
    "POST",
    {
      title: "第二項測試投票",
      options: ["選項 X", "選項 Y"]
    }
  );
  assert.equal(response.status, 201);
  const secondPoll = await json(response);

  response = await call(
    `/api/polls/${secondPoll.pollId}`,
    tokens.operator,
    "PATCH",
    { status: "open" }
  );
  assert.equal(response.status, 200);

  response = await call(
    `/api/polls/${secondPoll.pollId}/vote`,
    tokens.patrol,
    "POST",
    { optionId: firstOptionId }
  );
  assert.equal(response.status, 400);
  console.log("PASS：不能選擇其他投票的選項");

  // 10. 關閉投票
  response = await call(
    `/api/polls/${pollId}`,
    tokens.operator,
    "PATCH",
    { status: "closed" }
  );
  assert.equal(response.status, 200);
  console.log("PASS：營運方可以關閉投票");

  // 11. 關閉後不能再投票
  response = await call(
    `/api/polls/${pollId}/vote`,
    tokens.operator,
    "POST",
    { optionId: firstOptionId }
  );
  assert.equal(response.status, 409);
  console.log("PASS：已關閉的投票不能再接受投票");

  // 12. 投票狀態與審計紀錄必須原子提交
  const priorPollAuditCount = raw.prepare("SELECT COUNT(*) AS total FROM audit_logs WHERE action='poll_status_changed'").get().total;
  raw.exec(`
    CREATE TRIGGER fail_poll_audit
    BEFORE INSERT ON audit_logs
    WHEN NEW.action='poll_status_changed'
    BEGIN SELECT RAISE(ABORT, 'forced audit failure'); END;
  `);
  response = await call(
    `/api/polls/${secondPoll.pollId}`,
    tokens.operator,
    "PATCH",
    { status: "closed" }
  );
  assert.equal(response.status, 500);
  assert.equal(raw.prepare("SELECT status FROM polls WHERE id=?").get(secondPoll.pollId).status, "open");
  assert.equal(raw.prepare("SELECT COUNT(*) AS total FROM audit_logs WHERE action='poll_status_changed'").get().total, priorPollAuditCount);
  raw.exec("DROP TRIGGER fail_poll_audit");
  console.log("PASS：審計寫入失敗時，投票狀態變更一併回滾");

  response = await call(
    `/api/polls/${secondPoll.pollId}`,
    tokens.operator,
    "PATCH",
    { status: "closed" }
  );
  assert.equal(response.status, 200);
  assert.equal(raw.prepare("SELECT status FROM polls WHERE id=?").get(secondPoll.pollId).status, "closed");

  // 13. 並行投票及並行關閉：同一人只能成功投票一次，狀態審計亦只能寫入一次。
  response = await call("/api/polls", tokens.operator, "POST", {
    title: "並行安全測試投票",
    options: ["並行選項 A", "並行選項 B"]
  });
  assert.equal(response.status, 201);
  const racePoll = await json(response);
  response = await call(`/api/polls/${racePoll.pollId}`, tokens.operator, "PATCH", { status: "open" });
  assert.equal(response.status, 200);
  const raceOptions = raw.prepare("SELECT id FROM poll_options WHERE poll_id=? ORDER BY id").all(racePoll.pollId);
  const simultaneousVotes = await Promise.all(Array.from({ length: 12 }, () =>
    call(`/api/polls/${racePoll.pollId}/vote`, tokens.patrol, "POST", { optionId: raceOptions[0].id })
  ));
  assert.equal(simultaneousVotes.filter(item => item.status === 200).length, 1);
  assert.equal(simultaneousVotes.filter(item => item.status === 409).length, 11);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM votes WHERE poll_id=?").get(racePoll.pollId).n, 1);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action='poll_voted' AND details LIKE ?").get(`%${racePoll.pollId}%`).n, 1);

  const priorRaceStatusAudits = raw.prepare(
    "SELECT COUNT(*) AS n FROM audit_logs WHERE action='poll_status_changed' AND details LIKE ?"
  ).get(`%"pollId":${racePoll.pollId}%`).n;
  pollReadBarrierId = racePoll.pollId;
  pollReadBarrierCount = 0;
  pollReadBarrierPromise = new Promise(resolve => { releasePollReadBarrier = resolve; });
  const OriginalDate = globalThis.Date;
  const fixedNow = OriginalDate.now();
  globalThis.Date = class extends OriginalDate {
    constructor(...args) { super(...(args.length ? args : [fixedNow])); }
    static now() { return fixedNow; }
  };
  let closeResults;
  try {
    closeResults = await Promise.all([
      call(`/api/polls/${racePoll.pollId}`, tokens.operator, "PATCH", { status: "closed" }),
      call(`/api/polls/${racePoll.pollId}`, tokens.operator, "PATCH", { status: "closed" })
    ]);
  } finally {
    globalThis.Date = OriginalDate;
    pollReadBarrierId = null;
    pollReadBarrierPromise = null;
    releasePollReadBarrier = null;
  }
  assert.deepEqual(closeResults.map(item => item.status).sort((a,b) => a-b), [200,409]);
  assert.equal(raw.prepare("SELECT status FROM polls WHERE id=?").get(racePoll.pollId).status, "closed");
  const finalRaceStatusAudits = raw.prepare(
    "SELECT COUNT(*) AS n FROM audit_logs WHERE action='poll_status_changed' AND details LIKE ?"
  ).get(`%"pollId":${racePoll.pollId}%`).n;
  assert.equal(finalRaceStatusAudits, priorRaceStatusAudits + 1);
  console.log("PASS：並行投票只記錄一張選票；並行狀態更新只產生一筆審計紀錄");

  // 13. 核對實際投票數
  const voteCount = raw.prepare(
    "SELECT COUNT(*) AS total FROM votes WHERE poll_id=?"
  ).get(pollId).total;

  assert.equal(voteCount, 1);
  console.log("PASS：資料庫只保存一張有效選票");

  // 13. 投票列表搜尋、狀態篩選及伺服器端分頁
  const listMarker = "poll-pagination-marker";
  for (let i = 0; i < 23; i++) {
    raw.prepare(`
      INSERT INTO polls(title,description,status,created_by,created_at,updated_at)
      VALUES(?,?,?,?,?,?)
    `).run(`${listMarker} ${i}`, "pagination content", i % 2 ? "open" : "draft", users.operator, now, now);
  }
  response = await call("/api/polls?q=poll-pagination-marker&status=draft&page=1", tokens.patrol);
  let pageData = await json(response);
  assert.equal(pageData.polls.length, 12);
  assert.equal(pageData.pagination.total, 12);
  assert.ok(pageData.polls.every(poll => !Object.hasOwn(poll, "_total_count")));
  response = await call("/api/polls?q=poll-pagination-marker&page=2", tokens.patrol);
  pageData = await json(response);
  assert.equal(pageData.polls.length, 3);
  assert.equal(pageData.pagination.page, 2);
  assert.equal(pageData.pagination.total, 23);
  assert.ok(pageData.polls.every(poll => !Object.hasOwn(poll, "_total_count")),
    "列表回應不可洩漏內部 window count 欄位");
  response = await call("/api/polls?q=poll-pagination-marker&page=99", tokens.patrol);
  pageData = await json(response);
  assert.equal(pageData.polls.length, 3, "超出範圍時應回傳最後一頁");
  assert.equal(pageData.pagination.page, 2);
  assert.equal(pageData.pagination.total, 23);
  response = await call("/api/polls?q=no-such-poll-marker", tokens.patrol);
  pageData = await json(response);
  assert.equal(pageData.pagination.total, 0);
  raw.prepare("DELETE FROM polls WHERE title LIKE ?").run(listMarker + " %");
  console.log("PASS：投票中心支援搜尋、狀態篩選及伺服器端分頁");

  console.log("\n全部投票 API 測試通過！");
} catch (error) {
  console.error("\n投票 API 測試失敗：", error);
  process.exitCode = 1;
} finally {
  raw.close();
}
