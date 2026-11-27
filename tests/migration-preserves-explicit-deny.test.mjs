import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const db = new DatabaseSync(":memory:");
db.exec("PRAGMA foreign_keys = ON");

const migrations = [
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
  "migrations/0015_v0521_list_indexes.sql"
];

try {
  for (const migration of migrations) db.exec(readFileSync(migration, "utf8"));

  const roles = {
    supervisor: "1558431419405959289",
    inspector: "1159793180615643156"
  };

  // 既有資料庫可能有管理員明確拒絕的授權；v0.5.34 的補齊操作
  // 必須保留這些拒絕，不能把 INSERT OR IGNORE 變成覆寫授權。
  const deny = db.prepare(
    "INSERT INTO role_permissions(role_id,permission,granted) VALUES(?,?,0)"
  );
  deny.run(roles.supervisor, "polls.create");
  deny.run(roles.inspector, "polls.create");
  deny.run(roles.supervisor, "suggestions.create");

  db.exec(readFileSync("migrations/0016_v0534_intern_role.sql", "utf8"));
  db.exec(readFileSync("migrations/0017_v0547_guild_analytics.sql", "utf8"));
  deny.run(roles.inspector, "tasks.view");
  db.exec(readFileSync("migrations/0018_team_tasks.sql", "utf8"));
  deny.run(roles.inspector, "announcements.view");
  db.exec(readFileSync("migrations/0019_announcement_center.sql", "utf8"));
  deny.run(roles.inspector, "calendar.view");
  db.exec(readFileSync("migrations/0020_team_calendar.sql", "utf8"));

  const grantValue = db.prepare(
    "SELECT granted FROM role_permissions WHERE role_id=? AND permission=?"
  );
  assert.equal(grantValue.get(roles.supervisor, "polls.create")?.granted, 0,
    "監督員既有的投票建立拒絕必須保留");
  assert.equal(grantValue.get(roles.inspector, "polls.create")?.granted, 0,
    "糾察既有的投票建立拒絕必須保留");
  assert.equal(grantValue.get(roles.inspector, "announcements.view")?.granted, 0, "新公告查看權不得覆蓋管理員既有明確拒絕");
  assert.equal(grantValue.get(roles.inspector, "calendar.view")?.granted, 0, "新行事曆查看權不得覆蓋管理員既有明確拒絕");
  assert.equal(grantValue.get(roles.inspector, "tasks.view")?.granted, 0,
    "新任務查看權不得覆蓋管理員既有明確拒絕");
  assert.equal(grantValue.get(roles.supervisor, "suggestions.create")?.granted, 0,
    "監督員既有的建議提交拒絕必須保留");

  const internId = "1116738865055682722";
  const internPermissions = db.prepare(
    "SELECT permission FROM role_permissions WHERE role_id=? AND granted=1 ORDER BY permission"
  ).all(internId).map(row => row.permission);
  assert.deepEqual(internPermissions, [
    "announcements.view",
    "calendar.view",
    "contributions.view",
    "dashboard.view",
    "forum.view",
    "guild.analytics.view",
    "polls.view",
    "staff.view",
    "suggestions.view",
    "tasks.view"
  ], "實習身分只可取得查看權");

  console.log("PASS：v0.5.34 權限補齊不會覆蓋既有明確拒絕");
  console.log("PASS：實習身分只取得六項查看權");
} finally {
  db.close();
}
