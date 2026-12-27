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
raw.exec(readFileSync("migrations/0013_v053_forum.sql", "utf8"));
raw.exec(readFileSync("migrations/0014_v0520_query_indexes.sql", "utf8"));
raw.exec(readFileSync("migrations/0015_v0521_list_indexes.sql", "utf8"));
raw.exec(readFileSync("migrations/0016_v0534_intern_role.sql", "utf8"));
raw.exec(readFileSync("migrations/0018_team_tasks.sql", "utf8"));
raw.exec(readFileSync("migrations/0019_announcement_center.sql", "utf8"));
raw.exec(readFileSync("migrations/0020_team_calendar.sql", "utf8"));
raw.exec(readFileSync("migrations/0021_personal_notifications.sql", "utf8"));
raw.exec(readFileSync("migrations/0022_notification_event_types.sql", "utf8"));

// 驗證新增索引存在，並確認既有稽核資料索引仍保留。
const logIndexes = new Set(raw.prepare("SELECT name FROM sqlite_master WHERE type='index'").all().map(row => row.name));
for (const indexName of [
  "idx_site_visit_logs_created",
  "idx_site_visit_logs_visitor_id",
  "idx_system_activity_logs_created",
  "idx_system_activity_logs_event_created",
  "idx_audit_logs_action_created",
  "idx_audit_created"
]) assert.ok(logIndexes.has(indexName), `Missing expected log index: ${indexName}`);
console.log("PASS：後台日誌查詢索引已建立，既有稽核索引保留");

let forumDeleteReadBarrierId = null;
let forumDeleteReadBarrierCount = 0;
let releaseForumDeleteReadBarrier = null;
let forumDeleteReadBarrierPromise = null;
let contributionEditReadBarrierId = null;
let contributionEditReadBarrierCount = 0;
let releaseContributionEditReadBarrier = null;
let contributionEditReadBarrierPromise = null;
let contributionReviewReadBarrierId = null;
let contributionReviewReadBarrierCount = 0;
let releaseContributionReviewReadBarrier = null;
let contributionReviewReadBarrierPromise = null;
let failSessionHeartbeatWrites = false;
let opsLogsBatchCalls = 0;
let contributionListReadQueries = 0;

const db = {
  batch(statements) {
    if (statements.length === 6 &&
        statements.some(item => item._sql.includes("FROM site_visit_logs")) &&
        statements.some(item => item._sql.includes("FROM audit_logs"))) {
      opsLogsBatchCalls++;
    }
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
      return Promise.resolve(results);
    } catch (error) {
      raw.exec("ROLLBACK");
      throw error;
    }
  },
  prepare(sql) {
    if (sql.includes("FROM contributions c") &&
        sql.includes("ORDER BY c.created_at DESC, c.id DESC") &&
        sql.includes("LIMIT ? OFFSET ?")) {
      contributionListReadQueries++;
    }
    return {
      bind(...args) {
        const statement = raw.prepare(sql);
        return {
          _sql: sql,
          _args: args,
          first: async () => {
            const row = statement.get(...args) || null;
            if (forumDeleteReadBarrierId !== null &&
                sql.includes("SELECT id, author_discord_id, content FROM forum_messages WHERE id=?") &&
                Number(args[0]) === forumDeleteReadBarrierId) {
              forumDeleteReadBarrierCount++;
              if (forumDeleteReadBarrierCount === 2) releaseForumDeleteReadBarrier();
              await forumDeleteReadBarrierPromise;
            }
            if (contributionEditReadBarrierId !== null &&
                sql.includes("SELECT * FROM contributions WHERE id=?") &&
                Number(args[0]) === contributionEditReadBarrierId) {
              contributionEditReadBarrierCount++;
              if (contributionEditReadBarrierCount === 2) releaseContributionEditReadBarrier();
              await contributionEditReadBarrierPromise;
            }
            if (contributionReviewReadBarrierId !== null &&
                sql.includes("SELECT id, status FROM contributions WHERE id=?") &&
                Number(args[0]) === contributionReviewReadBarrierId) {
              contributionReviewReadBarrierCount++;
              if (contributionReviewReadBarrierCount === 2) releaseContributionReviewReadBarrier();
              await contributionReviewReadBarrierPromise;
            }
            return row;
          },
          all: async () => ({ results: statement.all(...args) }),
          run: async () => {
            if (failSessionHeartbeatWrites && sql.includes("UPDATE sessions SET last_seen_at")) {
              throw new Error("D1_ERROR: daily row write limit exceeded");
            }
            const result = statement.run(...args);
            return {
              success: true,
              meta: { changes: Number(result.changes), last_row_id: Number(result.lastInsertRowid || 0) }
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
          meta: { changes: Number(result.changes) }
        };
      }
    };
  }
};

const roles = {
  patrol: "1159793180615643156",
  moderator: "1133269378310361168",
  team: "1514640635703984278",
  intern: "1116738865055682722"
};

const users = {
  patrol: "200000000000000001",
  moderator: "200000000000000002",
  team: "200000000000000003",
  intern: "200000000000000004"
};

const tokens = {
  patrol: "test-patrol-token",
  moderator: "test-moderator-token",
  team: "test-team-token",
  intern: "test-intern-token"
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
const expiry = Math.floor(Date.now() / 1000) + 3600;

for (const name of Object.keys(users)) {
raw.prepare(`
    INSERT INTO staff (
      discord_id, username, global_name, role_ids_json,
      role_title, rank, can_manage, status,
      first_seen_at, last_seen_at
    ) VALUES (?, ?, ?, ?, ?, ?, 0, 'active', ?, ?)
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

raw.prepare(
  "UPDATE staff SET roles_checked_at=?, roles_verified_at=? WHERE discord_id IN (?,?,?,?)"
).run(
  checkedAt,
  checkedAt,
  users.patrol,
  users.moderator,
  users.team,
  users.intern
);

raw.prepare(`
  INSERT INTO staff (
    discord_id, username, global_name, role_ids_json,
    role_title, rank, can_manage, status,
    first_seen_at, last_seen_at
  ) VALUES (?, ?, ?, ?, ?, ?, 0, 'active', ?, ?)
`).run(
  "200000000000000099",
  "target",
  "target",
  "[]",
  "target",
  0,
  now,
  now
);

const env = {
  DB: db,
  ROLE_MAP_JSON: JSON.stringify({
    "1132601307006517360": { title: "營運方", rank: 1000, canManage: true },
    "1559400878317519184": { title: "理事會", rank: 900, canManage: false },
    "1558431419405959289": { title: "監督員", rank: 800, canManage: false },
    "1063490366222893066": { title: "管理員", rank: 700, canManage: false },
    "1133269378310361168": { title: "版主", rank: 600, canManage: false },
    "1159793180615643156": { title: "糾察", rank: 500, canManage: false },
    "1116738865055682722": { title: "實習", rank: 0, canManage: false }
  }),
  ASSETS: {
    fetch: async () => new Response("Not found", { status: 404 })
  }
};

async function call(path, token, method = "GET", body, fetchSite) {
  const request = new Request(`https://example.test${path}`, {
    method,
    headers: {
      Origin: "https://example.test",
      ...(fetchSite ? { "Sec-Fetch-Site": fetchSite } : {}),
      Cookie: `ng_session=${token}`,
      ...(body ? { "content-type": "application/json" } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });

  return app.fetch(request, env);
}

// Authentication cookies must be unique. Multiple same-name values can be
// introduced by old cookie paths or proxies; request order must not choose an identity.
const duplicateSessionResponse = await app.fetch(
  new Request("https://example.test/api/me", {
    headers: {
      Cookie: `ng_session=${tokens.patrol}; ng_session=${tokens.moderator}`
    }
  }),
  env
);
assert.equal(duplicateSessionResponse.status, 401);
console.log("PASS：重複登入 Cookie 不會令伺服器在不同帳戶之間任意選擇身分");

const originalFetch = globalThis.fetch;
try {
  console.log("===== 個人通知中心權限及任務事件整合測試 =====");
  const createdTaskResponse = await call("/api/tasks", tokens.moderator, "POST", {
    title: "通知中心整合測試",
    description: "驗證任務指派通知",
    assigneeDiscordId: users.patrol,
    dueDate: ""
  });
  assert.equal(createdTaskResponse.status, 201);
  const createdTask = await createdTaskResponse.json();
  const assignedNotificationsResponse = await call("/api/notifications", tokens.patrol);
  assert.equal(assignedNotificationsResponse.status, 200);
  const assignedNotifications = await assignedNotificationsResponse.json();
  const assignmentNotice = assignedNotifications.notifications.find(item => item.type === "task_assigned" && Number(item.entity_id) === createdTask.id);
  assert.ok(assignmentNotice, "assignee must receive a notification for a newly assigned task");
  assert.equal(assignmentNotice.read_at, null);
  const creatorInboxBeforeStatus = await (await call("/api/notifications", tokens.moderator)).json();
  assert.equal(creatorInboxBeforeStatus.notifications.some(item => Number(item.entity_id) === createdTask.id), false,
    "task creator must not receive their own assignment event");
  const forbiddenRead = await call("/api/notifications/" + assignmentNotice.id + "/read", tokens.intern, "POST", {});
  assert.equal(forbiddenRead.status, 404, "another account must not read a notification it does not own");
  const taskStatusResponse = await call("/api/tasks/" + createdTask.id, tokens.patrol, "PATCH", { status:"in_progress" });
  assert.equal(taskStatusResponse.status, 200);
  const creatorInboxAfterStatus = await (await call("/api/notifications", tokens.moderator)).json();
  assert.ok(creatorInboxAfterStatus.notifications.some(item => item.type === "task_status" && Number(item.entity_id) === createdTask.id),
    "task creator must receive status changes made by the assignee");
  const publishedAnnouncementResponse = await call("/api/announcements", tokens.moderator, "POST", {
    title:"通知中心公告測試",
    body:"公告發布應通知其他在職工作人員",
    publish:true
  });
  assert.equal(publishedAnnouncementResponse.status, 201);
  const publishedAnnouncement = await publishedAnnouncementResponse.json();
  const patrolInboxAfterAnnouncement = await (await call("/api/notifications", tokens.patrol)).json();
  assert.ok(patrolInboxAfterAnnouncement.notifications.some(item => item.type === "announcement_published" && Number(item.entity_id) === publishedAnnouncement.id));
  const draftAnnouncementResponse = await call("/api/announcements", tokens.moderator, "POST", {
    title:"通知中心草稿測試",
    body:"草稿不應通知任何人",
    publish:false
  });
  assert.equal(draftAnnouncementResponse.status, 201);
  const draftAnnouncement = await draftAnnouncementResponse.json();
  const patrolInboxAfterDraft = await (await call("/api/notifications", tokens.patrol)).json();
  assert.equal(patrolInboxAfterDraft.notifications.some(item => Number(item.entity_id) === draftAnnouncement.id), false);
  raw.prepare("INSERT OR REPLACE INTO role_permissions(role_id,permission,granted) VALUES(?,?,1)").run(roles.moderator,"announcements.manage");
  const publishDraftResponse = await call("/api/announcements/" + draftAnnouncement.id, tokens.moderator, "PATCH", { action:"publish" });
  assert.equal(publishDraftResponse.status, 200);
  const patrolInboxAfterDraftPublish = await (await call("/api/notifications", tokens.patrol)).json();
  assert.ok(patrolInboxAfterDraftPublish.notifications.some(item => item.type === "announcement_published" && Number(item.entity_id) === draftAnnouncement.id),
    "publishing a saved draft must notify active staff exactly when it becomes published");
  const createdCalendarResponse = await call("/api/calendar", tokens.moderator, "POST", {
    title:"通知中心行事曆測試",
    description:"活動建立通知",
    eventDate:"2026-12-05",
    allDay:true,
    category:"event"
  });
  assert.equal(createdCalendarResponse.status, 201);
  const createdCalendar = await createdCalendarResponse.json();
  const patrolInboxAfterCalendar = await (await call("/api/notifications", tokens.patrol)).json();
  assert.ok(patrolInboxAfterCalendar.notifications.some(item => item.type === "calendar_event_created" && Number(item.entity_id) === createdCalendar.id));
  const taskSearch = await (await call("/api/search?q=" + encodeURIComponent("通知中心整合測試"),tokens.moderator)).json();
  assert.ok(taskSearch.results.some(item => item.kind === "task" && Number(item.id) === createdTask.id));
  const announcementSearch = await (await call("/api/search?q=" + encodeURIComponent("通知中心公告測試"),tokens.patrol)).json();
  assert.ok(announcementSearch.results.some(item => item.kind === "announcement" && Number(item.id) === publishedAnnouncement.id));
  const calendarSearch = await (await call("/api/search?q=" + encodeURIComponent("通知中心行事曆測試"),tokens.patrol)).json();
  assert.ok(calendarSearch.results.some(item => item.kind === "calendar" && Number(item.id) === createdCalendar.id));
  raw.prepare("UPDATE role_permissions SET granted=0 WHERE role_id=? AND permission='announcements.view'").run(roles.intern);
  const restrictedSearch = await (await call("/api/search?q=" + encodeURIComponent("通知中心公告測試"),tokens.intern)).json();
  assert.equal(restrictedSearch.results.some(item => item.kind === "announcement"),false,
    "global search must not reveal content from a module the current role cannot view");
  raw.prepare("UPDATE role_permissions SET granted=1 WHERE role_id=? AND permission='announcements.view'").run(roles.intern);
  const shortSearch = await (await call("/api/search?q=a",tokens.patrol)).json();
  assert.deepEqual(shortSearch.results,[]);
  const markReadResponse = await call("/api/notifications/" + assignmentNotice.id + "/read", tokens.patrol, "POST", {});
  assert.equal(markReadResponse.status, 200);
  const markedInbox = await (await call("/api/notifications", tokens.patrol)).json();
  assert.ok(markedInbox.notifications.find(item => Number(item.id) === Number(assignmentNotice.id)).read_at);
  for (let index = 0; index < 105; index += 1) {
    raw.prepare("INSERT INTO staff_notifications(recipient_discord_id,type,title,body,target_tab,entity_id,actor_discord_id,created_at) VALUES(?,?,?,?,?,?,?,?)")
      .run(users.patrol,"task_status","大量通知測試","驗證分頁外未讀數量","tasks",null,users.moderator,"2026-11-28T10:00:00+08:00");
  }
  const largeInbox = await (await call("/api/notifications", tokens.patrol)).json();
  const expectedUnreadCount = raw.prepare("SELECT COUNT(*) AS count FROM staff_notifications WHERE recipient_discord_id=? AND read_at IS NULL").get(users.patrol).count;
  assert.equal(largeInbox.notifications.length, 100, "notification payload must stay bounded");
  assert.equal(largeInbox.unreadCount, expectedUnreadCount, "unread badge must count records beyond the 100-item page");
  const markAllResponse = await call("/api/notifications/read-all", tokens.moderator, "POST", {});
  assert.equal(markAllResponse.status, 200);
  const creatorInboxAfterReadAll = await (await call("/api/notifications", tokens.moderator)).json();
  assert.equal(creatorInboxAfterReadAll.unreadCount, 0);
  console.log("PASS：任務指派及進度變更通知正確送達；收件人隔離、單則已讀及全部已讀均正常");

  console.log("===== API 請求大小限制測試 =====");
  const oversizedRequest = new Request("https://example.test/api/forum/messages", {
    method: "POST",
    headers: { Origin: "https://example.test", "Sec-Fetch-Site": "same-origin", Cookie: `ng_session=${tokens.moderator}`, "content-type": "application/json" },
    body: JSON.stringify({ content: "x".repeat(70 * 1024) })
  });
  const oversizedResponse = await app.fetch(oversizedRequest, env);
  assert.equal(oversizedResponse.status, 413);
  console.log("PASS：超過 64 KB 的 API 寫入請求會在解析及資料修改前被拒絕");

  const visitLogsBeforeOversizedRequest = Number(raw.prepare("SELECT COUNT(*) AS total FROM site_visit_logs").get().total);
  const oversizedVisitRequest = new Request("https://example.test/track/visit", {
    method: "POST",
    headers: { Origin: "https://example.test", "Sec-Fetch-Site": "same-origin", "content-type": "application/json" },
    body: JSON.stringify({ path: "/dashboard/guide", padding: "x".repeat(5 * 1024) })
  });
  const oversizedVisitResponse = await app.fetch(oversizedVisitRequest, env);
  assert.equal(oversizedVisitResponse.status, 413);
  assert.equal(Number(raw.prepare("SELECT COUNT(*) AS total FROM site_visit_logs").get().total), visitLogsBeforeOversizedRequest,
    "oversized anonymous visit requests must be rejected before parsing or writing a log");
  console.log("PASS：未登入頁面追蹤請求超過 4 KB 會在解析及寫入前被拒絕");

  const priorReadLimiter = env.API_READ_RATE_LIMITER;
  const visitIpRateLimitKeys = [];
  env.API_READ_RATE_LIMITER = {
    async limit({ key }) { visitIpRateLimitKeys.push(key); return { success: false }; }
  };
  const visitLogsBeforeIpLimit = Number(raw.prepare("SELECT COUNT(*) AS total FROM site_visit_logs").get().total);
  const rateLimitedVisitRequest = new Request("https://example.test/track/visit", {
    method: "POST",
    headers: {
      Origin: "https://example.test",
      "Sec-Fetch-Site": "same-origin",
      "CF-Connecting-IP": "203.0.113.10",
      Cookie: "ng_visitor=rate-limit-test",
      "content-type": "application/json"
    },
    body: JSON.stringify({ path: "/dashboard/guide" })
  });
  const rateLimitedVisitResponse = await app.fetch(rateLimitedVisitRequest, env);
  assert.equal(rateLimitedVisitResponse.status, 429);
  assert.ok(visitIpRateLimitKeys[0]?.startsWith("visit-ip:"), "IP limiter keys must use a namespaced hash");
  assert.equal(Number(raw.prepare("SELECT COUNT(*) AS total FROM site_visit_logs").get().total), visitLogsBeforeIpLimit,
    "IP rate-limited visits must not create log rows");
  if (priorReadLimiter === undefined) delete env.API_READ_RATE_LIMITER;
  else env.API_READ_RATE_LIMITER = priorReadLimiter;
  console.log("PASS：匿名頁面追蹤另受 IP 雜湊速率限制，避免更換 Cookie 繞過限制");

  console.log("===== OAuth 登入回調防循環及重放測試 =====");
  const oauthStateCountBefore = raw.prepare("SELECT COUNT(*) AS count FROM oauth_states").get().count;
  const callbackResponse = await app.fetch(new Request("https://example.test/auth/callback"), env);
  assert.equal(callbackResponse.status, 400);
  assert.equal(callbackResponse.headers.get("location"), null);
  const oauthStateCountAfter = raw.prepare("SELECT COUNT(*) AS count FROM oauth_states").get().count;
  assert.equal(oauthStateCountAfter, oauthStateCountBefore);
  console.log("PASS：/auth/callback 缺少 code/state 時直接回報驗證錯誤，不會重新導向 Discord 或建立新 OAuth state");

  // 一次性 state 必須先被消耗；即使 Discord token 交換失敗，也不可重放同一 state。
  const replayState = "oauth-state-replay-test";
  raw.prepare("INSERT INTO oauth_states(state,expires_at) VALUES(?,?)")
    .run(replayState, Math.floor(Date.now() / 1000) + 600);
  let oauthFetchCount = 0;
  globalThis.fetch = async () => {
    oauthFetchCount++;
    return new Response("simulated invalid authorization code", { status: 400 });
  };
  const replayRequest = () => new Request(
    "https://example.test/auth/callback?code=mock-code&state="+replayState,
    { headers: { Cookie: "ng_oauth_state="+replayState } }
  );
  const firstCallback = await app.fetch(replayRequest(), env);
  assert.equal(firstCallback.status, 502);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM oauth_states WHERE state=?").get(replayState).n, 0);
  const replayCallback = await app.fetch(replayRequest(), env);
  assert.equal(replayCallback.status, 400);
  assert.equal(oauthFetchCount, 1);
  globalThis.fetch = originalFetch;
  console.log("PASS：OAuth state 在首次回調即一次性消耗；Discord 交換失敗後重放仍被拒絕");

  console.log("===== API 權限整合測試 =====");

  const staffTotalFixture = "staff-total-index-fixture";
  const insertStaffTotalFixture = raw.prepare(`
    INSERT INTO contributions(staff_discord_id,category,description,points,created_by,created_at,status)
    VALUES(?,?,?,?,?,?,?)
  `);
  insertStaffTotalFixture.run(users.patrol, "索引測試", staffTotalFixture + "-active-a", 10, users.moderator, now, "active");
  insertStaffTotalFixture.run(users.patrol, "索引測試", staffTotalFixture + "-active-b", 20, users.moderator, now, "active");
  insertStaffTotalFixture.run(users.patrol, "索引測試", staffTotalFixture + "-returned", 900, users.moderator, now, "returned");
  insertStaffTotalFixture.run(users.moderator, "索引測試", staffTotalFixture + "-other", 7, users.moderator, now, "active");

  let response = await call("/api/staff", tokens.patrol);
  assert.equal(response.status, 200);
  const staffTotalData = await response.clone().json();
  const patrolTotal = staffTotalData.staff.find(item => item.discordId === users.patrol)?.contributionTotal;
  const moderatorTotal = staffTotalData.staff.find(item => item.discordId === users.moderator)?.contributionTotal;
  assert.equal(patrolTotal, 30, "名冊貢獻總分只計算該工作人員的 active 紀錄");
  assert.equal(moderatorTotal, 7, "每位工作人員的貢獻總分必須互相獨立");
  assert.ok(staffTotalData.staff.every(item => item.contributionTotal >= 0));

  console.log("===== 工作人員名冊角色中繼資料非阻塞載入測試 =====");
  const previousBotToken = env.DISCORD_BOT_TOKEN;
  const previousGuildId = env.DISCORD_GUILD_ID;
  let releaseRoleMetadataFetch;
  let roleMetadataFetchStarted = false;
  const pendingRoleMetadataFetch = new Promise(resolve => { releaseRoleMetadataFetch = resolve; });
  const roleMetadataTasks = [];
  env.DISCORD_BOT_TOKEN = "test-bot-token";
  env.DISCORD_GUILD_ID = "test-guild-id";
  globalThis.fetch = () => {
    roleMetadataFetchStarted = true;
    return pendingRoleMetadataFetch;
  };
  try {
    const rosterRequest = new Request("https://example.test/api/staff", {
      headers: { Origin: "https://example.test", Cookie: `ng_session=${tokens.patrol}` }
    });
    const rosterResponse = await app.fetch(rosterRequest, env, {
      waitUntil(task) { roleMetadataTasks.push(task); }
    });
    assert.equal(rosterResponse.status, 200);
    const rosterData = await rosterResponse.json();
    assert.equal(roleMetadataFetchStarted, true, "角色中繼資料刷新應在背景啟動");
    assert.equal(roleMetadataTasks.length, 1, "背景刷新應交由 Worker waitUntil 管理");
    assert.ok(rosterData.roles.every(role => role.color === null), "冷快取時應先回傳安全的中性色回退資料");
    releaseRoleMetadataFetch(new Response("[]", { status: 200, headers: { "content-type": "application/json" } }));
    await Promise.all(roleMetadataTasks);
  } finally {
    globalThis.fetch = originalFetch;
    if (previousBotToken === undefined) delete env.DISCORD_BOT_TOKEN;
    else env.DISCORD_BOT_TOKEN = previousBotToken;
    if (previousGuildId === undefined) delete env.DISCORD_GUILD_ID;
    else env.DISCORD_GUILD_ID = previousGuildId;
  }
  console.log("PASS：Discord 角色中繼資料冷快取時，名冊 API 不等待外部請求，並於背景刷新");

  raw.prepare("DELETE FROM contributions WHERE description LIKE ?").run(staffTotalFixture + "%");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("x-frame-options"), "DENY");
  const contentSecurityPolicy = response.headers.get("content-security-policy") || "";
  assert.ok(contentSecurityPolicy.includes("default-src"));
  assert.ok(contentSecurityPolicy.includes("style-src-elem 'self'"), "inline style elements must be blocked by CSP");
  assert.equal(response.headers.get("cross-origin-opener-policy"), "same-origin");
  assert.equal(response.headers.get("cross-origin-resource-policy"), "same-origin");
  assert.equal(response.headers.get("x-permitted-cross-domain-policies"), "none");
  assert.ok((response.headers.get("strict-transport-security") || "").includes("max-age=31536000"));
  console.log("PASS：API 回應包含基本安全標頭及跨來源隔離政策");

  const suggestionFixture = "suggestion-window-count-fixture";
  const insertSuggestionFixture = raw.prepare(`
    INSERT INTO suggestions(title,description,status,submitted_by,created_at,updated_at)
    VALUES(?,?,'pending',?,?,?)
  `);
  for (let i = 0; i < 25; i++) {
    insertSuggestionFixture.run(suggestionFixture + " " + i, "pagination fixture " + i, users.patrol, now, now);
  }
  const suggestionPageOne = await call("/api/suggestions?q=suggestion-window-count-fixture&page=1", tokens.patrol);
  assert.equal(suggestionPageOne.status, 200);
  const suggestionPageOneData = await suggestionPageOne.json();
  assert.equal(suggestionPageOneData.suggestions.length, 20);
  assert.equal(suggestionPageOneData.pagination.total, 25);
  assert.equal(suggestionPageOneData.pagination.totalPages, 2);
  assert.equal(Object.hasOwn(suggestionPageOneData.suggestions[0], "_total_count"), false);
  const suggestionPageTwo = await call("/api/suggestions?q=suggestion-window-count-fixture&page=2", tokens.patrol);
  const suggestionPageTwoData = await suggestionPageTwo.json();
  assert.equal(suggestionPageTwoData.suggestions.length, 5);
  assert.equal(suggestionPageTwoData.pagination.page, 2);
  const suggestionOutOfRange = await call("/api/suggestions?q=suggestion-window-count-fixture&page=99", tokens.patrol);
  const suggestionOutOfRangeData = await suggestionOutOfRange.json();
  assert.equal(suggestionOutOfRangeData.suggestions.length, 5);
  assert.equal(suggestionOutOfRangeData.pagination.page, 2);
  assert.equal(suggestionOutOfRangeData.pagination.total, 25);
  raw.prepare("DELETE FROM suggestions WHERE title LIKE ?").run(suggestionFixture + "%");
  console.log("PASS：建議列表 window count 保留搜尋、分頁、超界回最後一頁及不洩漏內部欄位");
  console.log("PASS：糾察可以查看職員名單");
  console.log("===== 實習身分只讀權限整合測試 =====");
  for (const path of ["/api/staff", "/api/contributions", "/api/forum/messages", "/api/suggestions", "/api/polls"]) {
    const readResponse = await call(path, tokens.intern);
    assert.equal(readResponse.status, 200, "實習應可查看：" + path);
  }
  for (const [path, body] of [
    ["/api/contributions", { title: "intern test", content: "read only", category: "其他", score: 1 }],
    ["/api/forum/messages", { content: "intern test" }],
    ["/api/suggestions", { title: "intern test", description: "read only" }],
    ["/api/polls", { title: "intern test", options: ["A", "B"] }]
  ]) {
    const writeResponse = await call(path, tokens.intern, "POST", body);
    assert.equal(writeResponse.status, 403, "實習不得寫入：" + path);
  }
  console.log("PASS：實習可查看名冊、貢獻、論壇、建議及投票，但所有新增操作均由伺服器拒絕");


  response = await call("/track/visit", tokens.patrol, "POST", { path: "/dashboard/contributions" });
  assert.equal(response.status, 200);
  assert.equal(raw.prepare("SELECT path FROM site_visit_logs WHERE actor_discord_id=? AND path=? ORDER BY id DESC LIMIT 1").get(users.patrol, "/dashboard/contributions").path, "/dashboard/contributions");
  for (const path of ["/dashboard/guide", "/dashboard/guild-analytics"]) {
    response = await call("/track/visit", tokens.patrol, "POST", { path });
    assert.equal(response.status, 200, "前端實際存在的頁面必須可記錄訪問：" + path);
  }
  response = await call("/track/visit", tokens.patrol, "POST", { path: "/not-a-real-page" });
  assert.equal(response.status, 400);
  response = await call("/track/visit", tokens.patrol, "POST", { path: "/dashboard/staff" }, "cross-site");
  assert.equal(response.status, 403);
  console.log("PASS：SPA 頁面訪問會記錄實際頁面路徑，並拒絕非法或跨站追蹤請求");

  const readLogsBefore = Number(raw.prepare("SELECT COUNT(*) AS total FROM system_activity_logs WHERE route='/api/contributions'").get().total);
  response = await call("/api/contributions", tokens.patrol);
  assert.equal(response.status, 200);
  const readLogsAfter = Number(raw.prepare("SELECT COUNT(*) AS total FROM system_activity_logs WHERE route='/api/contributions'").get().total);
  assert.equal(readLogsAfter, readLogsBefore, "成功的唯讀 API 不應逐次寫入活動日誌");

  response = await call("/api/contributions", tokens.intern, "POST", { title: "權限測試", content: "不得寫入", category: "其他", score: 1 });
  assert.equal(response.status, 403);
  const deniedLog = raw.prepare("SELECT event_type, actor_discord_id FROM system_activity_logs WHERE route='/api/contributions' ORDER BY id DESC LIMIT 1").get();
  assert.equal(deniedLog.event_type, "access_denied");
  assert.equal(deniedLog.actor_discord_id, users.intern);
  console.log("PASS：成功的唯讀 API 不產生高頻日誌寫入；權限拒絕仍完整記錄");

  console.log("===== 理事會 Discord 身分同步回歸測試 =====");
  const priorSyncManage = raw.prepare("SELECT granted FROM role_permissions WHERE role_id=? AND permission='permissions.manage'").get(roles.moderator);
  raw.prepare("INSERT OR REPLACE INTO role_permissions(role_id,permission,granted) VALUES(?, 'permissions.manage', 1)").run(roles.moderator);
  const councilMemberId = "200000000000000198";
  raw.prepare("UPDATE staff SET sync_seen_at=?").run(Math.floor(Date.now() / 1000) + 60);
  env.DISCORD_BOT_TOKEN = "test-bot-token";
  env.DISCORD_GUILD_ID = "test-guild-id";
  const priorDiscordFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify([{
    user: { id: councilMemberId, username: "council-test", global_name: "Council Test", avatar: null },
    roles: ["1559400878317519184"],
    nick: "Council Test"
  }]), { status: 200, headers: { "content-type": "application/json" } });
  try {
    const councilSyncResponse = await call("/api/staff/sync", tokens.moderator, "POST", {});
    assert.equal(councilSyncResponse.status, 200);
    const councilSyncData = await councilSyncResponse.json();
    assert.equal(councilSyncData.sync.status, "completed");
    const councilRow = raw.prepare("SELECT role_title, rank, status, role_ids_json FROM staff WHERE discord_id=?").get(councilMemberId);
    assert.equal(councilRow.status, "active");
    assert.equal(councilRow.role_title, "理事會");
    assert.equal(councilRow.rank, 900);
    assert.deepEqual(JSON.parse(councilRow.role_ids_json), ["1559400878317519184"]);
  } finally {
    globalThis.fetch = priorDiscordFetch;
    if (priorSyncManage?.granted === undefined) raw.prepare("DELETE FROM role_permissions WHERE role_id=? AND permission='permissions.manage'").run(roles.moderator);
    else raw.prepare("UPDATE role_permissions SET granted=? WHERE role_id=? AND permission='permissions.manage'").run(priorSyncManage.granted, roles.moderator);
  }
  console.log("PASS：理事會身分組由 ROLE_MAP_JSON 設定同步並正確保存職級");

  const insertContribution = raw.prepare(`
    INSERT INTO contributions(staff_discord_id,category,description,points,created_by,created_at,status)
    VALUES(?,?,?,?,?,?,'active')
  `);
  for (let i = 0; i < 31; i++) {
    insertContribution.run(users.patrol, "分頁測試", "pagination marker " + i, 1, users.moderator, now);
  }
  const contributionListQueriesBefore = contributionListReadQueries;
  const contributionPageOne = await call("/api/contributions?q=pagination%20marker&status=active&page=1", tokens.patrol);
  assert.equal(contributionListReadQueries - contributionListQueriesBefore, 1, "一般貢獻列表頁應以一次 D1 查詢取得資料及總數");
  const contributionPageOneData = await contributionPageOne.json();
  assert.equal(contributionPageOneData.contributions.length, 30);
  assert.equal(contributionPageOneData.pagination.total, 31);
  assert.equal(contributionPageOneData.pagination.totalPages, 2);
  const contributionPageTwo = await call("/api/contributions?q=pagination%20marker&status=active&page=2", tokens.patrol);
  const contributionPageTwoData = await contributionPageTwo.json();
  assert.equal(contributionPageTwoData.contributions.length, 1);
  assert.equal(contributionPageTwoData.pagination.page, 2);
  const lastPageFallback = await call("/api/contributions?q=pagination%20marker&status=active&page=99", tokens.patrol);
  const lastPageFallbackData = await lastPageFallback.json();
  assert.equal(lastPageFallbackData.contributions.length, 1, "超出範圍時應回到最後一頁");
  assert.equal(lastPageFallbackData.pagination.page, 2);
  assert.equal(lastPageFallbackData.pagination.total, 31);
  assert.equal(Object.hasOwn(lastPageFallbackData.contributions[0], "_total_count"), false, "內部總數欄位不得洩漏至 API 回應");
  const returnedOnly = await call("/api/contributions?status=returned", tokens.patrol);
  assert.equal((await returnedOnly.json()).pagination.total, 0);
  const categoryOnly = await call("/api/contributions?category=%E5%88%86%E9%A0%81%E6%B8%AC%E8%A9%A6", tokens.patrol);
  assert.equal((await categoryOnly.json()).pagination.total, 31, "類別篩選應由伺服器端套用");
  const categoryAll = await call("/api/contributions?category=all", tokens.patrol);
  assert.equal((await categoryAll.json()).pagination.total, 31, "全部類別不得套用額外篩選");
  const categoryAndKeyword = await call("/api/contributions?category=%E5%88%86%E9%A0%81%E6%B8%AC%E8%A9%A6&q=marker%2030&status=active", tokens.patrol);
  assert.equal((await categoryAndKeyword.json()).pagination.total, 1, "類別、關鍵字及狀態應可組合篩選");
  const unknownCategory = await call("/api/contributions?category=不存在的類別", tokens.patrol);
  assert.equal((await unknownCategory.json()).pagination.total, 0);
  const lazyTargetStaffId = raw.prepare("SELECT discord_id FROM staff WHERE status='active' ORDER BY discord_id LIMIT 1").get()?.discord_id;
  assert.ok(lazyTargetStaffId, "按需歷史測試需要至少一名在職工作人員");
  const lazyContributionId = Number(raw.prepare(`
    INSERT INTO contributions(staff_discord_id,category,description,points,created_by,created_at,status)
    VALUES(?,?,?,?,?,?,'active')
  `).run(lazyTargetStaffId, "按需載入測試", "lazy-detail marker", 2, users.moderator, now).lastInsertRowid);
  raw.prepare(`
    INSERT INTO contribution_reviews(contribution_id,reviewer_discord_id,decision,reason,created_at)
    VALUES(?,?, 'agree', '延遲載入審核測試', ?)
  `).run(lazyContributionId, users.moderator, now);
  raw.prepare(`
    INSERT INTO contribution_history(contribution_id,actor_discord_id,old_value,new_value,created_at)
    VALUES(?,?,?,?,?)
  `).run(lazyContributionId, users.moderator, '{"points":1}', '{"points":2}', now);
  const lazyListResponse = await call("/api/contributions?q=lazy-detail%20marker", tokens.patrol);
  assert.equal(lazyListResponse.status, 200);
  const lazyListData = await lazyListResponse.json();
  const lazyListRecord = lazyListData.contributions.find(item => Number(item.id) === lazyContributionId);
  assert.ok(lazyListRecord);
  assert.equal(Boolean(lazyListRecord.reviewed_by_me), false);
  assert.equal(Object.hasOwn(lazyListRecord, "reviews"), false, "列表不應載入審核歷史");
  assert.equal(Object.hasOwn(lazyListRecord, "history"), false, "列表不應載入修改歷史");
  const lazyDetailResponse = await call("/api/contributions/" + lazyContributionId, tokens.patrol);
  assert.equal(lazyDetailResponse.status, 200);
  const lazyDetailData = await lazyDetailResponse.json();
  assert.equal(lazyDetailData.reviews.length, 1);
  assert.equal(lazyDetailData.history.length, 1);
  const deniedLazyDetail = await call("/api/contributions/" + lazyContributionId, tokens.team);
  assert.equal(deniedLazyDetail.status, 403, "沒有 contributions.view 權限者不得讀取歷史");
  raw.prepare("DELETE FROM contribution_reviews WHERE contribution_id=?").run(lazyContributionId);
  raw.prepare("DELETE FROM contribution_history WHERE contribution_id=?").run(lazyContributionId);
  raw.prepare("DELETE FROM contributions WHERE id=?").run(lazyContributionId);
  console.log("PASS：貢獻紀錄列表省略歷史資料，單筆歷史按需讀取並沿用查看權限");

  raw.prepare("DELETE FROM contributions WHERE description LIKE 'pagination marker %'").run();
  console.log("PASS：貢獻紀錄支援關鍵字、狀態篩選及伺服器端分頁");
  // 僅在這個測試區段暫時授予營運方日誌權限，完成後立即還原。
  const priorManage = raw.prepare("SELECT granted FROM role_permissions WHERE role_id=? AND permission='permissions.manage'").get(roles.moderator);
  raw.prepare("INSERT OR REPLACE INTO role_permissions(role_id,permission,granted) VALUES(?, 'permissions.manage', 1)").run(roles.moderator);
  console.log("===== 隱身狀態權威回傳測試 =====");
  const presenceTarget = "200000000000000099";
  raw.prepare("UPDATE staff SET presence_status='online' WHERE discord_id=?").run(presenceTarget);
  const hidePresence = await call("/api/staff/" + presenceTarget + "/presence", tokens.moderator, "PATCH", { hidden: true });
  assert.equal(hidePresence.status, 200);
  const hidePresenceData = await hidePresence.json();
  assert.equal(hidePresenceData.hidden, true);
  assert.equal(hidePresenceData.presenceStatus, "online");
  const showPresence = await call("/api/staff/" + presenceTarget + "/presence", tokens.moderator, "PATCH", { hidden: false });
  assert.equal(showPresence.status, 200);
  const showPresenceData = await showPresence.json();
  assert.equal(showPresenceData.hidden, false);
  assert.equal(showPresenceData.presenceStatus, "online", "解除隱身必須以伺服器現有在線狀態為準");
  const deniedPresence = await call("/api/staff/" + presenceTarget + "/presence", tokens.patrol, "PATCH", { hidden: true });
  assert.equal(deniedPresence.status, 403);
  console.log("PASS：隱身開關回傳伺服器權威在線狀態，並維持營運方權限限制");

  const pageTwo = await call("/api/ops/logs?visitorsPage=2", tokens.moderator);
  assert.equal(pageTwo.status, 200);
  const pageTwoData = await pageTwo.json();
  assert.equal(pageTwoData.pages.visitors, 2);
  assert.equal(pageTwoData.pages.activities, 1);
  assert.equal(Object.hasOwn(pageTwoData, "monitoring"), false, "一般日誌載入不應額外執行監察聚合查詢");
  const deniedMonitoring = await call("/api/ops/logs/monitoring", tokens.patrol);
  assert.equal(deniedMonitoring.status, 403, "安全監察必須維持營運方權限限制");
  const today = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
  raw.prepare("INSERT INTO audit_logs(actor_discord_id,action,target_discord_id,details,created_at) VALUES(?,?,?,?,?)")
    .run(users.moderator, "test_export_marker", users.patrol, "filter marker details", now);
  raw.prepare("INSERT INTO system_activity_logs(actor_discord_id,event_type,method,route,status_code,details,created_at) VALUES(?,?,?,?,?,?,?)")
    .run(users.moderator, "test_filter_marker", "GET", "/test/filter-marker", 200, "filter marker", now);
  raw.prepare("INSERT INTO site_visit_logs(visitor_key_hash,actor_discord_id,path,user_agent,created_at) VALUES(?,?,?,?,?)").run("anonymous-visitor-hash", null, "/", "Mozilla/5.0 Guest", now);
  raw.prepare("INSERT INTO site_visit_logs(visitor_key_hash,actor_discord_id,path,user_agent,created_at) VALUES(?,?,?,?,?)").run("linked-user-hash", users.moderator, "/privacy.html", "Mozilla/5.0 Member", now);
  const opsLogsBatchCallsBefore = opsLogsBatchCalls;
  const visitorCheck = await call("/api/ops/logs", tokens.moderator);
  assert.equal(opsLogsBatchCalls - opsLogsBatchCallsBefore, 1, "六類營運日誌應合併為一次 D1 batch 往返");
  const serverTiming = visitorCheck.headers.get("Server-Timing") || "";
  assert.match(serverTiming, /app;dur=[0-9.]+/);
  assert.match(serverTiming, /d1;dur=[0-9.]+;desc="\d+ calls\/\d+ statements(?:; \d+ pending)?"/);
  assert.doesNotMatch(serverTiming, /SELECT|discord_id|token|cookie/i);
  const visitorData = await visitorCheck.json();
  assert.ok(visitorData.visitors.some(item => item.visitor_key_hint === "anonymous-visitor-hash".slice(-8)));
  assert.ok(visitorData.users.some(item => item.visitor_key_hint === "linked-user-hash".slice(-8) && item.discord_id === users.moderator));
  assert.equal(visitorData.visitors[0].visit_count, 1);
  raw.prepare("INSERT INTO site_visit_logs(visitor_key_hash,actor_discord_id,path,user_agent,created_at) VALUES(?,?,?,?,?)").run("utc8-before-midnight", null, "/", "tz-marker", "2026-11-23T15:59:59.000Z");
  raw.prepare("INSERT INTO site_visit_logs(visitor_key_hash,actor_discord_id,path,user_agent,created_at) VALUES(?,?,?,?,?)").run("utc8-after-midnight", null, "/", "tz-marker", "2026-11-23T16:00:00.000Z");
  const utc8Boundary = await call("/api/ops/logs?q=tz-marker&from=2026-11-24&to=2026-11-24", tokens.moderator);
  const utc8Data = await utc8Boundary.json();
  assert.deepEqual(utc8Data.visitors.map(item => item.visitor_key_hint), ["utc8-after-midnight".slice(-8)]);
  raw.prepare("INSERT INTO system_activity_logs(actor_discord_id,event_type,method,route,status_code,details,created_at) VALUES(?,?,?,?,?,?,?)").run(users.moderator, "login_success", "GET", "/auth/callback", 200, "split-marker", now);
  raw.prepare("INSERT INTO system_activity_logs(actor_discord_id,event_type,method,route,status_code,details,created_at) VALUES(?,?,?,?,?,?,?)").run(users.moderator, "rate_limited", "GET", "/api/staff", 429, "split-marker", now);
  const splitCheck = await call("/api/ops/logs?q=split-marker", tokens.moderator);
  const splitData = await splitCheck.json();
  assert.ok(splitData.logins.some(item => item.event_type === "login_success"));
  assert.ok(splitData.security.some(item => item.event_type === "rate_limited"));
  assert.equal(splitData.activities.length, 0);
  const monitoringResponse = await call("/api/ops/logs/monitoring", tokens.moderator);
  assert.equal(monitoringResponse.status, 200);
  const monitoringData = await monitoringResponse.json();
  assert.ok(Array.isArray(monitoringData.monitoring.alerts));
  assert.ok(Number(monitoringData.monitoring.last24h.rate_limited || 0) >= 1);
  const filtered = await call("/api/ops/logs?q=filter%20marker&from="+today+"&to="+today, tokens.moderator);
  assert.equal(filtered.status, 200);
  const filteredData = await filtered.json();
  assert.ok(filteredData.activities.some(item => item.event_type === "test_filter_marker"));
  assert.ok(filteredData.audits.some(item => item.action === "test_export_marker"));
  assert.equal(filteredData.totals.activities, 1);
  assert.equal(filteredData.totals.audits, 1);
  assert.equal(filteredData.totals.visitors, 0);
  assert.equal(filteredData.totals.users, 0);
  assert.equal(filteredData.activities[0].total_count, 1);
  assert.equal(filteredData.audits[0].total_count, 1);
  const eventFiltered = await call("/api/ops/logs?eventType=test_filter_marker", tokens.moderator);
  assert.equal(eventFiltered.status, 200);
  const eventFilteredData = await eventFiltered.json();
  assert.ok(eventFilteredData.activities.some(item => item.event_type === "test_filter_marker"));
  assert.equal(eventFilteredData.totals.activities, 1);
  assert.equal(eventFilteredData.totals.audits, 0);
  const exported = await call("/api/ops/logs/export?from="+today+"&to="+today, tokens.moderator);
  assert.equal(exported.status, 200);
  assert.ok((exported.headers.get("content-type") || "").includes("text/csv"));
  const csvText = await exported.text();
  assert.ok(csvText.includes("test_export_marker"));
  assert.ok(csvText.includes("UTC+8"));
  const invalidExport = await call("/api/ops/logs/export?from=bad&to="+today, tokens.moderator);
  assert.equal(invalidExport.status, 400);
  const impossibleDate = await call("/api/ops/logs?from=2026-02-30&to=2026-02-30", tokens.moderator);
  assert.equal(impossibleDate.status, 400);
  const invalidPageText = await call("/api/ops/logs?visitorsPage=abc", tokens.moderator);
  assert.equal(invalidPageText.status, 400);
  const invalidPageZero = await call("/api/ops/logs?auditsPage=0", tokens.moderator);
  assert.equal(invalidPageZero.status, 400);
  const oversizedPage = await call("/api/ops/logs?visitorsPage=999999", tokens.moderator);
  assert.equal(oversizedPage.status, 200);
  assert.equal((await oversizedPage.json()).pages.visitors, 10000);
  const impossibleExportDate = await call("/api/ops/logs/export?from=2026-02-30&to=2026-02-30", tokens.moderator);
  assert.equal(impossibleExportDate.status, 400);
  const overlongExport = await call("/api/ops/logs/export?from=2026-01-01&to=2026-02-01", tokens.moderator);
  assert.equal(overlongExport.status, 400);
  const deniedExport = await call("/api/ops/logs/export?from="+today+"&to="+today, tokens.patrol);
  assert.equal(deniedExport.status, 403);
  console.log("PASS：後台日誌可按關鍵字、操作類型及日期範圍篩選");
  console.log("PASS：詳細管理紀錄 CSV 匯出受權限及日期範圍限制");
  if (priorManage) raw.prepare("UPDATE role_permissions SET granted=? WHERE role_id=? AND permission='permissions.manage'").run(priorManage.granted, roles.moderator);
  else raw.prepare("DELETE FROM role_permissions WHERE role_id=? AND permission='permissions.manage'").run(roles.moderator);
  console.log("PASS：各類日誌分別使用獨立頁碼");
  console.log("PASS：糾察可以查看貢獻紀錄");

  response = await call("/api/contributions", tokens.team);
  assert.equal(response.status, 403);
  console.log("PASS：沒有 contributions.view 權限者不能查看貢獻紀錄");

  response = await call(
    "/api/contributions",
    tokens.patrol,
    "POST",
    {
      staffDiscordId: "200000000000000099",
      category: "測試",
      description: "糾察不應成功新增",
      points: 5
    }
  );
  assert.equal(response.status, 403);
  console.log("PASS：糾察不能新增貢獻紀錄");

  response = await call(
    "/api/contributions",
    tokens.moderator,
    "POST",
    {
      staffDiscordId: users.moderator,
      category: "測試",
      description: "版主新增的測試紀錄",
      points: 5
    }
  );
  assert.equal(response.status, 200);
  console.log("PASS：版主可以新增貢獻紀錄");

  response = await call(
    "/api/contributions",
    tokens.moderator,
    "POST",
    {
      staffDiscordId: "200000000000000099",
      category: "測試",
      description: "版主為其他職員新增的測試紀錄",
      points: 3
    }
  );
  assert.equal(response.status, 200);
  console.log("PASS：版主可為其他職員新增貢獻紀錄");

  response = await call(
    "/api/contributions",
    tokens.team,
    "POST",
    {
      staffDiscordId: "200000000000000099",
      category: "測試",
      description: "不應成功",
      points: 5
    }
  );
  assert.equal(response.status, 403);
  console.log("PASS：管理團隊（總）不能單憑標記新增紀錄");

  response = await call("/api/staff", tokens.team);
  assert.equal(response.status, 403);
  console.log("PASS：管理團隊（總）不能查看職員名單");

  console.log("===== 交流論壇 API 權限測試 =====");
  for (const permission of ["forum.view","forum.create","forum.edit"]) {
    raw.prepare("INSERT OR REPLACE INTO role_permissions(role_id,permission,granted) VALUES(?,?,1)").run(roles.moderator, permission);
  }
  assert.equal(raw.prepare("SELECT granted FROM role_permissions WHERE role_id=? AND permission='forum.view'").get(roles.moderator).granted, 1);
  assert.equal(raw.prepare("SELECT granted FROM role_permissions WHERE role_id=? AND permission='forum.edit'").get(roles.moderator).granted, 1);
  response = await call("/api/me", tokens.moderator);
  assert.equal(response.status, 200);
  const moderatorPermissions = (await response.json()).permissions;
  assert.ok(moderatorPermissions.includes("forum.view"), "登入者權限集合必須載入論壇查看權");
  assert.ok(moderatorPermissions.includes("forum.edit"), "登入者權限集合必須載入本人修改權");
  response = await call("/api/forum/messages", tokens.moderator);
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).messages, []);
  response = await call("/api/forum/messages", tokens.moderator, "POST", { content: "論壇 API 測試訊息" });
  assert.equal(response.status, 201);
  const forumMessageId = (await response.json()).id;
  assert.ok(forumMessageId > 0);
  assert.equal(raw.prepare("SELECT author_discord_id FROM forum_messages WHERE id=?").get(forumMessageId).author_discord_id, users.moderator);
  response = await call("/api/forum/messages?afterId=" + forumMessageId, tokens.moderator);
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).messages, [], "游標之後沒有新訊息時應回傳空陣列");
  response = await call("/api/forum/messages", tokens.moderator, "POST", { content: "論壇增量測試訊息" });
  assert.equal(response.status, 201);
  const incrementalForumId = (await response.json()).id;
  response = await call("/api/forum/messages?afterId=" + forumMessageId, tokens.moderator);
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).messages.map(message => message.id), [incrementalForumId]);
  response = await call("/api/forum/messages?afterId=invalid", tokens.moderator);
  assert.equal(response.status, 400, "無效增量游標必須被拒絕");
  response = await call("/api/forum/messages/" + forumMessageId, tokens.moderator, "PATCH", { content: "已修改的論壇訊息" });
  if (response.status !== 200) console.log("論壇修改回應：", response.status, await response.clone().text());
  assert.equal(response.status, 200);
  assert.equal(raw.prepare("SELECT content FROM forum_messages WHERE id=?").get(forumMessageId).content, "已修改的論壇訊息");
  response = await call("/api/forum/messages/" + forumMessageId, tokens.moderator, "DELETE");
  assert.equal(response.status, 200);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM forum_messages WHERE id=?").get(forumMessageId).n, 0);
  response = await call("/api/forum/messages", tokens.moderator, "POST", { content: "其他成員的訊息" });
  assert.equal(response.status, 201);
  const otherMessageId = (await response.json()).id;
  response = await call("/api/forum/messages", tokens.patrol, "POST", { content: "糾察的訊息" });
  assert.equal(response.status, 201);
  const patrolMessageId = (await response.json()).id;
  response = await call("/api/forum/messages/" + patrolMessageId, tokens.patrol, "PATCH", { content: "未授權修改" });
  assert.equal(response.status, 403);
  response = await call("/api/forum/messages/" + patrolMessageId, tokens.patrol, "DELETE");
  assert.equal(response.status, 200, "糾察可以刪除自己的訊息");
  response = await call("/api/forum/messages/" + otherMessageId, tokens.patrol, "DELETE");
  assert.equal(response.status, 403, "糾察不可刪除其他成員的訊息");
  console.log("PASS：論壇訊息可建立、本人按權限修改／刪除；沒有相應權限的操作會被伺服器拒絕");

  // 並行刪除同一論壇訊息：只能刪除一次，且審計紀錄只寫一次。
  response = await call("/api/forum/messages", tokens.moderator, "POST", { content: "並行刪除一致性測試" });
  assert.equal(response.status, 201);
  const concurrentForumId = (await response.json()).id;
  const forumAuditBefore = raw.prepare(
    "SELECT COUNT(*) AS n FROM audit_logs WHERE action='forum_message_deleted' AND target_discord_id=?"
  ).get(String(concurrentForumId)).n;
  forumDeleteReadBarrierId = concurrentForumId;
  forumDeleteReadBarrierCount = 0;
  forumDeleteReadBarrierPromise = new Promise(resolve => { releaseForumDeleteReadBarrier = resolve; });
  let concurrentForumDeletes;
  try {
    concurrentForumDeletes = await Promise.all([
      call("/api/forum/messages/" + concurrentForumId, tokens.moderator, "DELETE"),
      call("/api/forum/messages/" + concurrentForumId, tokens.moderator, "DELETE")
    ]);
  } finally {
    forumDeleteReadBarrierId = null;
    forumDeleteReadBarrierPromise = null;
    releaseForumDeleteReadBarrier = null;
  }
  assert.deepEqual(concurrentForumDeletes.map(item => item.status).sort((a,b) => a-b), [200,409]);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM forum_messages WHERE id=?").get(concurrentForumId).n, 0);
  assert.equal(raw.prepare(
    "SELECT COUNT(*) AS n FROM audit_logs WHERE action='forum_message_deleted' AND target_discord_id=?"
  ).get(String(concurrentForumId)).n, forumAuditBefore + 1);
  console.log("PASS：並行刪除論壇訊息只產生一次刪除及一筆審計紀錄");

  // 以相同 updated_at 時間戳模擬極短時間內的競態；舊欄位比較必須阻止後到更新覆蓋。
  raw.prepare("INSERT OR REPLACE INTO role_permissions(role_id,permission,granted) VALUES(?, 'contributions.edit', 1)").run(roles.moderator);
  const fixedNow = new Date().toISOString();
  const contributionInsert = raw.prepare(`
    INSERT INTO contributions(staff_discord_id,category,description,points,created_by,created_at,updated_at,status)
    VALUES(?,?,?,?,?,?,?,'active')
  `);
  const concurrentContributionId = Number(contributionInsert.run(
    users.moderator, "並行修改", "初始內容", 2, users.moderator, fixedNow, fixedNow
  ).lastInsertRowid);
  contributionEditReadBarrierId = concurrentContributionId;
  contributionEditReadBarrierCount = 0;
  contributionEditReadBarrierPromise = new Promise(resolve => { releaseContributionEditReadBarrier = resolve; });
  const OriginalDate = globalThis.Date;
  const fixedEpoch = OriginalDate.parse(fixedNow);
  globalThis.Date = class extends OriginalDate {
    constructor(...args) { super(...(args.length ? args : [fixedEpoch])); }
    static now() { return fixedEpoch; }
  };
  let concurrentContributionEdits;
  try {
    concurrentContributionEdits = await Promise.all([
      call("/api/contributions/" + concurrentContributionId, tokens.moderator, "PATCH", {
        description: "並行版本 A", points: 3
      }),
      call("/api/contributions/" + concurrentContributionId, tokens.moderator, "PATCH", {
        description: "並行版本 B", points: 4
      })
    ]);
  } finally {
    globalThis.Date = OriginalDate;
    contributionEditReadBarrierId = null;
    contributionEditReadBarrierPromise = null;
    releaseContributionEditReadBarrier = null;
  }
  assert.deepEqual(concurrentContributionEdits.map(item => item.status).sort((a,b) => a-b), [200,409]);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM contribution_history WHERE contribution_id=?").get(concurrentContributionId).n, 1);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action='contribution_edited' AND details LIKE ?").get(`%"id":${concurrentContributionId}%`).n, 1);
  const editedContribution = raw.prepare("SELECT description, points FROM contributions WHERE id=?").get(concurrentContributionId);
  assert.ok(["並行版本 A","並行版本 B"].includes(editedContribution.description));
  assert.ok([3,4].includes(editedContribution.points));
  console.log("PASS：同時間戳並行修改只接受一個版本，歷史及審計只寫入一次");

  // 同一審核者快速重複提交，只允許一筆審核紀錄；其他不同審核者仍可各自審核。
  raw.prepare("INSERT OR REPLACE INTO role_permissions(role_id,permission,granted) VALUES(?, 'contributions.review', 1)").run(roles.moderator);
  const concurrentReviewContributionId = Number(contributionInsert.run(
    users.moderator, "並行審核", "審核測試內容", 1, users.moderator, fixedNow, null
  ).lastInsertRowid);
  contributionReviewReadBarrierId = concurrentReviewContributionId;
  contributionReviewReadBarrierCount = 0;
  contributionReviewReadBarrierPromise = new Promise(resolve => { releaseContributionReviewReadBarrier = resolve; });
  globalThis.Date = class extends OriginalDate {
    constructor(...args) { super(...(args.length ? args : [fixedEpoch])); }
    static now() { return fixedEpoch; }
  };
  let concurrentContributionReviews;
  try {
    concurrentContributionReviews = await Promise.all([
      call("/api/contributions/" + concurrentReviewContributionId + "/review", tokens.moderator, "POST", {
        decision: "agree", reason: "同意"
      }),
      call("/api/contributions/" + concurrentReviewContributionId + "/review", tokens.moderator, "POST", {
        decision: "object", reason: "重複提交測試"
      })
    ]);
  } finally {
    globalThis.Date = OriginalDate;
    contributionReviewReadBarrierId = null;
    contributionReviewReadBarrierPromise = null;
    releaseContributionReviewReadBarrier = null;
  }
  assert.deepEqual(concurrentContributionReviews.map(item => item.status).sort((a,b) => a-b), [200,409]);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM contribution_reviews WHERE contribution_id=?").get(concurrentReviewContributionId).n, 1);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action='contribution_reviewed' AND target_discord_id=?").get(String(concurrentReviewContributionId)).n, 1);
  console.log("PASS：同一審核者並行重複提交只保留一筆審核及一筆審計紀錄");
  raw.prepare("DELETE FROM contribution_reviews WHERE contribution_id IN (?,?)")
    .run(concurrentContributionId, concurrentReviewContributionId);
  raw.prepare("DELETE FROM contribution_history WHERE contribution_id IN (?,?)")
    .run(concurrentContributionId, concurrentReviewContributionId);
  raw.prepare("DELETE FROM contributions WHERE id IN (?,?)")
    .run(concurrentContributionId, concurrentReviewContributionId);



  console.log("===== 身分組完整權限管理 API 測試 =====");
  raw.prepare("INSERT OR REPLACE INTO role_permissions(role_id,permission,granted) VALUES(?, 'permissions.manage', 1)").run(roles.moderator);
  response = await call("/api/ops/permissions", tokens.moderator);
  assert.equal(response.status, 200);
  const permissionData = await response.json();
  assert.ok(permissionData.permissions.includes("forum.moderate"));
  assert.ok(permissionData.permissions.includes("contributions.edit"));
  const grants = Object.fromEntries(permissionData.permissions.map(permission => [permission, false]));
  for (const item of permissionData.grants) if (item.role_id === roles.patrol) grants[item.permission] = Number(item.granted) === 1;
  grants["permissions.manage"] = false;
  grants["forum.delete"] = true;
  response = await call("/api/ops/permissions/" + roles.patrol, tokens.moderator, "PUT", { grants });
  assert.equal(response.status, 200);
  assert.equal(raw.prepare("SELECT granted FROM role_permissions WHERE role_id=? AND permission='forum.delete'").get(roles.patrol).granted, 1);
  assert.equal(raw.prepare("SELECT granted FROM role_permissions WHERE role_id=? AND permission='permissions.manage'").get(roles.patrol).granted, 0);
  const escalation = { ...grants, "permissions.manage": true };
  response = await call("/api/ops/permissions/" + roles.patrol, tokens.moderator, "PUT", { grants: escalation });
  assert.equal(response.status, 400, "一般身分組不得透過編輯器獲得營運權限");
  raw.prepare("UPDATE role_permissions SET granted=0 WHERE role_id=? AND permission='permissions.manage'").run(roles.moderator);
  response = await call("/api/ops/permissions", tokens.patrol);
  assert.equal(response.status, 403);
  console.log("PASS：權限管理可列出全部已註冊權限並保存指定身分組設定；非營運身分組不可授予自己營運權限");

  console.log("===== 並行身分組刷新不應誤登出測試 =====");
  const roleRefreshNow = Math.floor(Date.now() / 1000);
  raw.prepare("UPDATE staff SET roles_checked_at=?, roles_verified_at=? WHERE discord_id=?")
    .run(roleRefreshNow - 301, roleRefreshNow, users.moderator);
  const priorRoleFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(
    JSON.stringify({ roles: [roles.moderator], nick: "moderator" }),
    { status: 200, headers: { "content-type": "application/json" } }
  );
  let parallelRoleRefresh;
  try {
    parallelRoleRefresh = await Promise.all([
      call("/api/me", tokens.moderator),
      call("/api/me", tokens.moderator)
    ]);
  } finally {
    globalThis.fetch = priorRoleFetch;
  }
  assert.deepEqual(
    parallelRoleRefresh.map(item => item.status).sort((a,b) => a-b),
    [200,200],
    "losing the five-minute role-refresh lease must not invalidate a still-verified active session"
  );
  assert.ok(raw.prepare("SELECT roles_checked_at FROM staff WHERE discord_id=?").get(users.moderator).roles_checked_at >= 100000000000);
  console.log("PASS：並行請求競爭同一身分組刷新租約時，不會誤把仍有效的 Session 回報為 401");

  // 模擬 Cloudflare D1 每日資料列寫入額度封鎖：Session 心跳失敗不可令唯讀 API 整體 500。
  raw.prepare("UPDATE sessions SET last_seen_at=? WHERE discord_id=?")
    .run(Math.floor(Date.now() / 1000) - 6 * 60, users.moderator);
  failSessionHeartbeatWrites = true;
  response = await call("/api/staff", tokens.moderator);
  assert.equal(response.status, 200, "D1 心跳寫入封鎖時，已登入唯讀 API 仍應正常回應");
  failSessionHeartbeatWrites = false;
  console.log("PASS：D1 寫入額度封鎖時 Session 心跳失敗不會令唯讀 API 崩潰");

  response = await call(
    "/api/contributions",
    "invalid-token"
  );
  assert.equal(response.status, 401);
  console.log("PASS：無效 Session 被拒絕");

  response = await call("/api/ops/sessions", tokens.patrol);
  assert.equal(response.status, 403);
  console.log("PASS：非營運方不能查看登入工作階段");

  response = await call(
    "/api/contributions",
    tokens.moderator,
    "POST",
    { staffDiscordId: users.moderator, category: "測試", description: "跨站請求", points: 1 },
    "cross-site"
  );
  assert.equal(response.status, 403);
  console.log("PASS：跨站寫入請求被 CSRF 防護拒絕");

  raw.prepare("UPDATE sessions SET last_seen_at=? WHERE discord_id=?")
    .run(Math.floor(Date.now() / 1000) - 31 * 60, users.patrol);
  response = await call("/api/staff", tokens.patrol);
  assert.equal(response.status, 401);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM sessions WHERE discord_id=?").get(users.patrol).n, 0);
  console.log("PASS：閒置超過 30 分鐘的 Session 自動失效並撤銷");

  // 讀取 API 亦有獨立速率限制，避免大量自動化抽取資料。
  env.API_READ_RATE_LIMITER = { limit: async () => ({ success: false }) };
  response = await call("/api/staff", tokens.moderator);
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("retry-after"), "60");
  console.log("PASS：已登入 API 讀取超出速率上限時回傳 429");
  delete env.API_READ_RATE_LIMITER;

  console.log("===== 使用者自行登出及 Session 撤銷測試 =====");
  response = await call("/auth/logout", tokens.intern, "POST", {});
  assert.equal(response.status, 200);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM sessions WHERE discord_id=?").get(users.intern).n, 0);
  response = await call("/api/staff", tokens.intern);
  assert.equal(response.status, 401);
  console.log("PASS：頭像選單登出端點會撤銷當前 Session，登出後 API 不再接受舊 Token");

  const count = raw.prepare(
    "SELECT COUNT(*) AS total FROM contributions"
  ).get().total;

  assert.equal(count, 2);
  console.log("PASS：資料庫只保存獲准的貢獻紀錄");

  console.log("===== 多社群租戶邊界整合測試 =====");
  raw.exec(readFileSync("migrations/0023_platform_tenancy.sql", "utf8"));
  raw.prepare(
    "INSERT INTO organizations(organization_id,slug,display_name,created_at,updated_at) VALUES(?,?,?,?,?)"
  ).run("customer-org", "customer-org", "Customer Organization", now, now);
  raw.prepare(
    "INSERT INTO communities(community_id,organization_id,discord_guild_id,display_name,created_at,updated_at) VALUES(?,?,?,?,?,?)"
  ).run("customer-community", "customer-org", "999999999999999999", "Customer Community", now, now);
  env.PLATFORM_TENANCY_ENABLED = "true";
  env.DISCORD_GUILD_ID = "982514140943896656";

  const tenantIdentityResponse = await app.fetch(new Request("https://example.test/api/me", {
    headers: {
      Cookie: `ng_session=${tokens.moderator}; ng_community=customer-community`
    }
  }), env);
  assert.equal(tenantIdentityResponse.status, 200);
  const tenantIdentity = await tenantIdentityResponse.json();
  assert.equal(tenantIdentity.tenantScoped, true);
  assert.deepEqual(tenantIdentity.permissions, []);
  assert.equal(tenantIdentity.staff.roleTitle, "平台成員");
  assert.deepEqual(tenantIdentity.staff.roleIds, []);
  assert.equal(tenantIdentity.staff.canManage, false);
  assert.equal(tenantIdentity.staff.contributionTotal, 0);
  assert.equal(tenantIdentity.staff.presenceStatus, "offline");

  for (const [path, method, body] of [
    ["/api/suggestions", "GET", null],
    ["/api/announcements", "GET", null],
    ["/api/tasks", "GET", null],
    ["/api/polls", "GET", null],
    ["/api/suggestions", "POST", { title: "Customer data", description: "Must not reach the legacy global table." }],
    ["/api/announcements", "POST", { title: "Customer data", body: "Must not reach the legacy global table." }]
  ]) {
    const response = await app.fetch(new Request("https://example.test" + path, {
      method,
      headers: {
        Origin: "https://example.test",
        Cookie: `ng_session=${tokens.moderator}; ng_community=customer-community`,
        ...(body ? { "content-type": "application/json" } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    }), env);
    assert.equal(response.status, 403, `${method} ${path} must be blocked for a non-primary tenant`);
    assert.equal((await response.json()).reason, "legacy_api_primary_community_only");
  }

  const ambiguousTenantRequest = await app.fetch(new Request("https://example.test/api/suggestions", {
    headers: {
      Cookie: `ng_session=${tokens.moderator}; ng_community=customer-community; ng_community=legacy-main`
    }
  }), env);
  assert.equal(ambiguousTenantRequest.status, 403);
  assert.equal((await ambiguousTenantRequest.json()).reason, "invalid_selected_community");

  const unknownTenantRequest = await app.fetch(new Request("https://example.test/api/suggestions", {
    headers: {
      Cookie: `ng_session=${tokens.moderator}; ng_community=not-registered`
    }
  }), env);
  assert.equal(unknownTenantRequest.status, 403);
  assert.equal((await unknownTenantRequest.json()).reason, "selected_community_unavailable");
  console.log("PASS：客戶社群不能透過建議、公告、任務及投票 API 讀寫主社群全域資料");
  console.log("PASS：不論查詢或寫入，租戶邊界均在業務資料 API 執行前拒絕");
  console.log("PASS：重複及不存在的社群選擇均 fail-closed");

  console.log("\\n全部 API 權限測試通過！");
} catch (error) {
  console.error("\\nAPI 測試失敗：", error);
  process.exitCode = 1;
} finally {
  globalThis.fetch = originalFetch;
  raw.close();
}

assert.ok(readFileSync("src/index.js", "utf8").includes("LEFT JOIN staff"));
assert.ok(readFileSync("src/index.js", "utf8").includes("s.expires_at AS session_expires_at"));
assert.ok(readFileSync("src/index.js", "utf8").includes("now - Number(row.session_last_seen_at || 0) >= 300"));
