import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const db = new DatabaseSync(":memory:");
db.exec("PRAGMA foreign_keys = ON");

const roles = {
  operator: "1132601307006517360",
  board: "1559400878317519184",
  supervisor: "1558431419405959289",
  admin: "1063490366222893066",
  moderator: "1133269378310361168",
  inspector: "1159793180615643156",
  intern: "1116738865055682722"
};

function granted(role, permission) {
  return db.prepare(`
    SELECT granted FROM role_permissions
    WHERE role_id=? AND permission=?
  `).get(roles[role], permission)?.granted === 1;
}

try {
  for (const file of [
    "migrations/0001_initial.sql",
    "migrations/0002_v02.sql",
    "migrations/0003_role_refresh.sql",
    "migrations/0004_v03_core.sql",
    "migrations/0005_v04_audit_presence.sql",
    "migrations/0006_v032_presence_privacy.sql",
    "migrations/0007_v035_visitor_tracking.sql",
    "migrations/0008_v038_session_security.sql",
    "migrations/0009_v0314_log_indexes.sql",
    "migrations/0010_v044_staff_sync_lease.sql",
    "migrations/0011_v0414_role_verification.sql",
    "migrations/0012_v0415_force_legacy_role_recheck.sql",
    "migrations/0013_v053_forum.sql",
    "migrations/0014_v0520_query_indexes.sql",
    "migrations/0015_v0521_list_indexes.sql",
    "migrations/0016_v0534_intern_role.sql",
    "migrations/0017_v0547_guild_analytics.sql",
    "migrations/0018_team_tasks.sql",
    "migrations/0019_announcement_center.sql",
    "migrations/0020_team_calendar.sql",
    "migrations/0021_personal_notifications.sql",
    "migrations/0022_notification_event_types.sql",
    "migrations/0023_platform_tenancy.sql",
    "migrations/0024_community_staff_identity.sql",
    "migrations/0025_organization_onboarding.sql",
    "migrations/0026_invitation_lifecycle_and_issuer_scope.sql",
    "migrations/0027_organization_invitation_issuer_scope.sql",
    "migrations/0028_invitation_lifecycle_guards.sql",
    "migrations/0029_community_staff_sync_locks.sql",
    "migrations/0030_community_staff_sync_stage.sql",
    "migrations/0031_platform_invitation_oauth_states.sql",
    "migrations/0032_platform_login_oauth_states.sql",
    "migrations/0033_module_entitlements.sql",
    "migrations/0034_platform_audit_events.sql",
    "migrations/0035_bot_registry_nonce_replay_guard.sql"
  ]) {
    db.exec(readFileSync(file, "utf8"));
    console.log("PASS：", file);
  }

  const tables = db.prepare(`
    SELECT name FROM sqlite_master
    WHERE type='table' ORDER BY name
  `).all().map(row => row.name);

  for (const name of [
    "staff", "contributions", "audit_logs",
    "sessions", "oauth_states", "role_permissions",
    "staff_history", "polls", "poll_options",
    "votes", "announcements", "announcement_reads", "suggestions", "suggestion_reviews",
    "contribution_reviews", "contribution_history",
    "staff_sync_state", "site_visit_logs", "system_activity_logs", "forum_messages", "guild_analytics_snapshots", "team_tasks", "announcements", "announcement_reads", "calendar_events", "calendar_rsvps", "staff_notifications", "organizations", "organization_memberships", "communities", "community_memberships", "community_roles", "community_role_permissions", "platform_access_grants", "platform_access_grant_actions", "community_staff", "community_staff_history", "organization_role_permissions", "organization_invitations", "community_invitations", "community_staff_sync_locks", "community_staff_sync_stage", "platform_invitation_oauth_states", "platform_login_oauth_states", "platform_invitation_oauth_states", "module_entitlements"
  ]) {
    assert.ok(tables.includes(name), `缺少資料表：${name}`);
  }

  const nonceColumns = db.prepare("PRAGMA table_info(bot_registry_sync_nonces)").all().map(row => row.name);
  for (const name of ["nonce", "created_at", "expires_at"]) {
    assert.ok(nonceColumns.includes(name), `Bot registry nonce table missing: ${name}`);
  }
  assert.ok(db.prepare(
    "SELECT name FROM sqlite_master WHERE type='index' AND name=?"
  ).get("idx_bot_registry_sync_nonces_expiry"));
  assert.throws(() => db.prepare(
    "INSERT INTO bot_registry_sync_nonces(nonce, created_at, expires_at) VALUES(?,?,?)"
  ).run("invalid-nonce", 100, 200), /CHECK constraint failed/);

  const entitlementColumns = db.prepare("PRAGMA table_info(module_entitlements)").all().map(row => row.name);
  for (const name of ["community_id", "module_key", "status", "configuration_json", "starts_at", "expires_at", "updated_by_discord_id"]) {
    assert.ok(entitlementColumns.includes(name));
  }
  assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND name=?").get("idx_module_entitlements_status_expiry"));

  const contributionColumns = db.prepare(
    "PRAGMA table_info(contributions)"
  ).all().map(row => row.name);

  for (const name of [
    "status", "updated_at", "updated_by",
    "returned_at", "returned_by", "return_reason"
  ]) {
    assert.ok(contributionColumns.includes(name), `貢獻欄位缺少：${name}`);
  }

  const staffColumns = db.prepare(
    "PRAGMA table_info(staff)"
  ).all().map(row => row.name);

  assert.ok(staffColumns.includes("roles_checked_at"));
  assert.ok(staffColumns.includes("roles_verified_at"));
  assert.ok(staffColumns.includes("sync_seen_at"));
  assert.ok(staffColumns.includes("presence_status"));
  assert.ok(staffColumns.includes("presence_updated_at"));
  assert.ok(staffColumns.includes("presence_hidden"));

  const visitColumns = db.prepare(
    "PRAGMA table_info(site_visit_logs)"
  ).all().map(row => row.name);
  assert.ok(visitColumns.includes("user_agent"));

  const syncColumns = db.prepare("PRAGMA table_info(staff_sync_state)").all().map(row => row.name);
  for (const name of ["lease_token", "lease_expires_at", "last_error"]) {
    assert.ok(syncColumns.includes(name), `名冊同步欄位缺少：${name}`);
  }
  assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND name='idx_staff_sync_lease_expiry'").get());
  assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND name='idx_community_staff_sync_locks_expiry'").get());
  for (const indexName of [
    "idx_contributions_status_created_id",
    "idx_contributions_staff_status",
    "idx_contribution_reviews_contribution_created",
    "idx_contribution_history_contribution_created",
    "idx_suggestion_reviews_suggestion_created",
    "idx_suggestions_status_created",
    "idx_contributions_status_staff_points",
    "idx_contributions_created_id",
    "idx_suggestions_created_id",
    "idx_polls_created_id",
    "idx_votes_poll_id",
    "idx_staff_status_rank",
  ]) {
    assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND name=?").get(indexName), `缺少查詢效能索引：${indexName}`);
  }

  const invitationOAuthColumns = db.prepare(
    "PRAGMA table_info(platform_invitation_oauth_states)"
  ).all().map(row => row.name);
  for (const name of [
    "state_hash", "browser_nonce_hash", "invitation_type",
    "invitation_id", "token_hash", "created_at", "expires_at"
  ]) assert.ok(invitationOAuthColumns.includes(name), `邀請 OAuth 狀態缺少欄位：${name}`);
  assert.ok(db.prepare(
    "SELECT name FROM sqlite_master WHERE type='index' AND name='idx_platform_invitation_oauth_expiry'"
  ).get());

  const sessionColumns = db.prepare(
    "PRAGMA table_info(sessions)"
  ).all().map(row => row.name);
  assert.ok(sessionColumns.includes("last_seen_at"));

  for (const table of ["suggestions", "polls"]) {
    const columns = db.prepare(
      `PRAGMA table_info(${table})`
    ).all().map(row => row.name);

    for (const name of ["is_deleted", "deleted_at", "deleted_by"]) {
      assert.ok(columns.includes(name), `${table} 缺少 ${name}`);
    }
  }

  // 伺服器分析查看權獨立開放予所有現有工作人員身分組。
  for (const role of Object.keys(roles)) assert.equal(granted(role, "guild.analytics.view"), true, role + " 必須有伺服器分析查看權");
  // 公告中心：所有現有職員可閱讀；建立及管理權限只授予指定管理層級。
  for (const role of Object.keys(roles)) assert.equal(granted(role, "announcements.view"), true, role + " 必須能查看公告");
  for (const role of ["operator","board","supervisor","admin","moderator"]) assert.equal(granted(role, "announcements.create"), true, role + " 必須能建立公告");
  for (const role of ["operator","board","supervisor","admin"]) assert.equal(granted(role, "announcements.manage"), true, role + " 必須能管理公告");
  assert.equal(granted("moderator", "announcements.manage"), false);
  assert.equal(granted("inspector", "announcements.create"), false);
  assert.equal(granted("intern", "announcements.create"), false);


  // 六種身分組均可查看貢獻紀錄
  for (const role of Object.keys(roles)) {
    assert.equal(granted(role, "contributions.view"), true,
      `${role} 必須有貢獻查看權`);
  }

  // 論壇：六種工作人員身分組均可按配置進入，只有具管理權限者可管理他人訊息。
  for (const role of Object.keys(roles).filter(role => role !== "intern")) {
    assert.equal(granted(role, "forum.view"), true, `${role} 必須有論壇查看權`);
    assert.equal(granted(role, "forum.create"), true, `${role} 必須有論壇發言權`);
    assert.equal(granted(role, "forum.delete"), true, `${role} 必須能刪除自己的論壇訊息`);
  }
  assert.equal(granted("operator", "forum.moderate"), true);
  assert.equal(granted("board", "forum.moderate"), false);

  // 營運方
  for (const permission of [
    "contributions.create",
    "contributions.edit", "contributions.delete",
    "contributions.review", "contributions.return",
    "suggestions.delete", "polls.delete"
  ]) {
    assert.equal(granted("operator", permission), true,
      `營運方缺少 ${permission}`);
  }

  // 理事會：可管理及修改，不可刪除
    assert.equal(granted("board", "contributions.edit"), true);
  assert.equal(granted("board", "contributions.delete"), false);

  // 監督員：審核及退回，不可新增
  assert.equal(granted("supervisor", "contributions.review"), true);
  assert.equal(granted("supervisor", "contributions.return"), true);
  assert.equal(granted("supervisor", "contributions.create"), false);

  // 管理員：可新增，但不可管理、修改、刪除
  assert.equal(granted("admin", "contributions.create"), true);
  for (const permission of [
    "contributions.edit",
    "contributions.delete"
  ]) {
    assert.equal(granted("admin", permission), false);
  }

  // 版主可新增；糾察不可新增
  assert.equal(granted("moderator", "contributions.create"), true);
  assert.equal(granted("inspector", "contributions.create"), false);

  // 實習：只有查看權，未列出的權限全部維持預設拒絕。
  for (const permission of ["dashboard.view","staff.view","contributions.view","polls.view","suggestions.view","forum.view"]) {
    assert.equal(granted("intern", permission), true, "實習必須有查看權：" + permission);
  }
  for (const role of Object.keys(roles).filter(role => role !== "intern")) {
    assert.equal(granted(role, "polls.create"), true, role + " 保留既有建立投票權");
    assert.equal(granted(role, "suggestions.create"), true, role + " 保留既有提交建議權");
  }
  const internGranted = db.prepare("SELECT permission FROM role_permissions WHERE role_id=? AND granted=1").all(roles.intern).map(row => row.permission).sort();
  assert.deepEqual(internGranted, ["contributions.view","dashboard.view","forum.view","guild.analytics.view","polls.view","staff.view","suggestions.view","tasks.view","announcements.view","calendar.view"].sort());
  for (const permission of ["tasks.create","tasks.manage","staff.manage","staff.update_basic","contributions.create","contributions.edit","contributions.delete","contributions.review","contributions.return","polls.create","polls.manage","polls.vote","suggestions.create","suggestions.review","suggestions.audit","suggestions.delete","forum.create","forum.edit","forum.delete","forum.moderate","audit.view","permissions.manage"]) {
    assert.equal(granted("intern", permission), false, "實習不得擁有：" + permission);
  }

  // 只有營運方可刪除建議及投票
  for (const role of Object.keys(roles)) {
    if (role !== "operator") {
      assert.equal(granted(role, "suggestions.delete"), false);
      assert.equal(granted(role, "polls.delete"), false);
    }
  }

  const permissions = db.prepare(
    "SELECT COUNT(*) AS total FROM role_permissions"
  ).get().total;

  const roleCount = db.prepare(`
    SELECT COUNT(DISTINCT role_id) AS total
    FROM role_permissions
  `).get().total;

  assert.equal(roleCount, 8);
  for (const role of Object.keys(roles)) assert.equal(granted(role, "tasks.view"), true, role + " 必須可查看團隊任務");
  for (const role of Object.keys(roles)) assert.equal(granted(role, "announcements.view"), true, role + " 必須可查看公告");
  for (const role of Object.keys(roles)) assert.equal(granted(role, "calendar.view"), true, role + " 必須可查看團隊行事曆");
  for (const role of ["operator","board","supervisor","admin","moderator"]) assert.equal(granted(role, "calendar.create"), true);
  for (const role of ["operator","board","supervisor","admin"]) assert.equal(granted(role, "calendar.manage"), true);
  assert.equal(granted("intern","calendar.create"), false);
  assert.equal(granted("intern","calendar.manage"), false);
  for (const role of ["operator","board","supervisor","admin","moderator"]) assert.equal(granted(role, "announcements.create"), true, role + " 必須可發布公告");
  for (const role of ["operator","board","supervisor","admin"]) assert.equal(granted(role, "announcements.manage"), true, role + " 必須可管理公告");
  assert.equal(granted("intern", "announcements.create"), false);
  assert.equal(granted("intern", "announcements.manage"), false);
  assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND name='idx_announcements_status_pin_date'").get());
  for (const role of ["operator","board","supervisor","admin","moderator"]) assert.equal(granted(role, "tasks.create"), true, role + " 必須可建立團隊任務");
  for (const role of ["operator","board","supervisor","admin"]) assert.equal(granted(role, "tasks.manage"), true, role + " 必須可管理團隊任務");
assert.equal(db.prepare("SELECT COUNT(*) AS n FROM role_permissions WHERE permission = ?").get("contributions.manage").n, 0);

  const foreignKeys = db.prepare(
    "PRAGMA foreign_key_check"
  ).all();

  assert.equal(foreignKeys.length, 0);

  console.log("\n資料表數量：", tables.length);
  console.log("權限紀錄：", permissions);
  console.log("權限角色：", roleCount);
  console.log("PASS：新版資料表及欄位完整");
  console.log("PASS：六種身分組貢獻權限符合設定");
  console.log("PASS：只有營運方可刪除建議及投票");
  console.log("PASS：外鍵檢查沒有錯誤");
  console.log("\n全部 v0.3 遷移測試通過！");
} finally {
  db.close();
}
