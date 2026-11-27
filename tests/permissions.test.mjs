import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

import {
  parseRoleIds,
  loadPermissions,
  hasPermission,
  hasAllPermissions,
  hasAnyPermission
} from "../src/permissions.js";

const db = new DatabaseSync(":memory:");
db.exec("PRAGMA foreign_keys = ON");
db.exec(readFileSync("migrations/0002_v02.sql", "utf8"));

const adapter = {
  prepare(sql) {
    return {
      bind(...values) {
        return {
          all: async () => ({
            results: db.prepare(sql).all(...values)
          })
        };
      }
    };
  }
};

const ids = {
  operator: "1132601307006517360",
  council: "1559400878317519184",
  supervisor: "1558431419405959289",
  admin: "1063490366222893066",
  moderator: "1133269378310361168",
  patrol: "1159793180615643156",
  team: "1514640635703984278"
};

try {
  console.log("===== 權限引擎測試 =====");

  const operator = await loadPermissions(adapter, [ids.operator]);
  assert(operator.size > 0);
  console.log("PASS：營運方權限");

  const council = await loadPermissions(adapter, [ids.council]);
  assert(council.size > 0);
  console.log("PASS：理事會權限");

  const supervisor = await loadPermissions(adapter, [ids.supervisor]);
  assert(supervisor.size > 0);
  console.log("PASS：監督員權限");

  const admin = await loadPermissions(adapter, [ids.admin]);
  assert(admin.size > 0);
  console.log("PASS：管理員權限");

  const moderator = await loadPermissions(adapter, [ids.moderator]);
  assert(moderator.size > 0);
  console.log("PASS：版主權限");

  const patrol = await loadPermissions(adapter, [ids.patrol]);
  assert(patrol.size > 0);
  console.log("PASS：糾察權限");

  const team = await loadPermissions(adapter, [ids.team]);
  assert.equal(team.size, 0);
  console.log("PASS：管理團隊（總）沒有額外權限");

  // 權限邊界：有 audit.view 不代表可讀取僅限營運方的後台操作日誌。
  assert.equal(hasPermission(operator, "permissions.manage"), true);
  assert.equal(hasPermission(council, "permissions.manage"), false);
  assert.equal(hasPermission(council, "audit.view"), true);
  assert.equal(hasPermission(council, "suggestions.review"), true);
  assert.equal(hasPermission(supervisor, "permissions.manage"), false);
  assert.equal(hasPermission(supervisor, "audit.view"), true);
  assert.equal(hasPermission(admin, "permissions.manage"), false);
  assert.equal(hasPermission(moderator, "contributions.review"), false);
  assert.equal(hasPermission(patrol, "permissions.manage"), false);
  assert.equal(hasPermission(patrol, "suggestions.create"), true);
  console.log("PASS：各職級權限邊界及營運方專屬權限明確");

  const combined = await loadPermissions(adapter, [
    ids.patrol,
    ids.moderator
  ]);
  assert(combined.size >= patrol.size);
  console.log("PASS：多身分組權限合併");

  assert.equal(hasPermission(null, "staff.manage"), false);
  assert.equal(hasPermission(new Set(), "staff.manage"), false);
  console.log("PASS：預設拒絕");

  assert.equal(hasAllPermissions(operator, []), false);
  assert.equal(hasAnyPermission(patrol, []), false);
  console.log("PASS：多項權限判斷");

  const parsed = parseRoleIds({
    role_ids_json: JSON.stringify([
      ids.operator,
      ids.council,
      "invalid",
      ids.operator
    ])
  });

  assert.deepEqual(parsed, [ids.operator, ids.council]);
  assert.deepEqual(parseRoleIds({ role_ids_json: "invalid" }), []);
  console.log("PASS：Discord 角色 ID 安全解析");

  console.log("\\n全部權限引擎測試通過！");
} catch (error) {
  console.error("\\n測試失敗：", error);
  process.exitCode = 1;
} finally {
  db.close();
}
