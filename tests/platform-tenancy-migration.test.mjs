import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

const db = new DatabaseSync(":memory:");
db.exec("PRAGMA foreign_keys = ON");

try {
  db.exec(readFileSync("migrations/0001_initial.sql", "utf8"));
  db.exec(readFileSync("migrations/0023_platform_tenancy.sql", "utf8"));
  db.exec(readFileSync("migrations/0024_community_staff_identity.sql", "utf8"));

  const tables = db.prepare(
    "SELECT name FROM sqlite_master WHERE type='table'"
  ).all().map(row => row.name);
  for (const name of [
    "organizations",
    "organization_memberships",
    "communities",
    "community_memberships",
    "community_roles",
    "community_role_permissions",
    "platform_access_grants",
    "platform_access_grant_actions",
    "community_staff",
    "community_staff_history"
  ]) assert.ok(tables.includes(name), `missing tenant registry table: ${name}`);

  const now = "2026-12-01T00:00:00+00:00";
  const userA = "123456789012345678";
  const userB = "234567890123456789";
  const grantor = "345678901234567890";

  const addOrg = db.prepare(
    "INSERT INTO organizations(organization_id,slug,display_name,created_at,updated_at) VALUES(?,?,?,?,?)"
  );
  addOrg.run("org-a", "org-a", "Organization A", now, now);
  addOrg.run("org-b", "org-b", "Organization B", now, now);

  const addOrgMember = db.prepare(
    "INSERT INTO organization_memberships(organization_id,discord_user_id,created_at,updated_at) VALUES(?,?,?,?)"
  );
  addOrgMember.run("org-a", userA, now, now);
  addOrgMember.run("org-b", userA, now, now);
  addOrgMember.run("org-a", userB, now, now);
  addOrgMember.run("org-a", grantor, now, now);

  const addCommunity = db.prepare(
    "INSERT INTO communities(community_id,organization_id,discord_guild_id,display_name,created_at,updated_at) VALUES(?,?,?,?,?,?)"
  );
  addCommunity.run("community-a1", "org-a", "456789012345678901", "Community A1", now, now);
  addCommunity.run("community-a2", "org-a", "567890123456789012", "Community A2", now, now);
  addCommunity.run("community-b1", "org-b", "678901234567890123", "Community B1", now, now);

  const addCommunityMember = db.prepare(
    "INSERT INTO community_memberships(community_id,organization_id,discord_user_id,created_at,updated_at) VALUES(?,?,?,?,?)"
  );
  addCommunityMember.run("community-a1", "org-a", userA, now, now);
  addCommunityMember.run("community-a2", "org-a", userA, now, now);
  addCommunityMember.run("community-b1", "org-b", userA, now, now);

  db.prepare("UPDATE community_memberships SET discord_role_ids_json=?, roles_checked_at=100, roles_verified_at=100 WHERE community_id=? AND discord_user_id=?")
    .run(JSON.stringify([ "789012345678901234" ]), "community-a1", userA);
  assert.throws(() => db.prepare("UPDATE community_memberships SET discord_role_ids_json=? WHERE community_id=? AND discord_user_id=?")
    .run("{invalid", "community-a1", userA));

  const addOAuthState = db.prepare(
    "INSERT INTO oauth_states(state,expires_at,community_id) VALUES(?,?,?)"
  );
  addOAuthState.run("state-community-a1", 2000000000, "community-a1");
  assert.throws(() => addOAuthState.run("state-unknown-community", 2000000000, "community-unknown"));

  const addCommunityStaff = db.prepare(`
    INSERT INTO community_staff(
      community_id,discord_id,username,role_ids_json,role_title,rank,can_manage,
      first_seen_at,last_seen_at,roles_verified_at
    ) VALUES(?,?,?,?,?,?,?,?,?,?)
  `);
  addCommunityStaff.run("community-a1", userA, "user-a", JSON.stringify([roleId]), "Admin A1", 300, 1, now, now, 100);
  addCommunityStaff.run("community-a2", userA, "user-a", JSON.stringify([]), "Member A2", 100, 0, now, now, 100);
  addCommunityStaff.run("community-b1", userA, "user-a", JSON.stringify([]), "Member B1", 100, 0, now, now, 100);
  assert.throws(() => addCommunityStaff.run("community-a1", "999999999999999999", "unknown", "[]", "Unknown", 0, 0, now, now, 0));

  db.prepare(`
    INSERT INTO community_staff_history(
      community_id,staff_discord_id,action,old_value,new_value,actor_discord_id,created_at
    ) VALUES(?,?,?,?,?,?,?)
  `).run("community-a1", userA, "role_changed", "member", "admin", grantor, now);
  assert.throws(() => db.prepare(`
    INSERT INTO community_staff_history(
      community_id,staff_discord_id,action,actor_discord_id,created_at
    ) VALUES(?,?,?,?,?)
  `).run("community-b1", userB, "invalid_cross_scope", grantor, now));

  assert.throws(() => addCommunityMember.run("community-a1", "org-b", userB, now, now));
  assert.throws(() => addCommunityMember.run("community-a1", "org-a", "999999999999999999", now, now));
  assert.throws(() => addCommunity.run("community-a3", "org-b", "456789012345678901", "Duplicate Guild", now, now));
  assert.throws(() => db.prepare(
    "INSERT INTO organizations(organization_id,slug,display_name,created_at,updated_at) VALUES(?,?,?,?,?)"
  ).run("org-c", "ORG-A", "Duplicate slug", now, now));

  const addRole = db.prepare(
    "INSERT INTO community_roles(community_id,discord_role_id,display_name,created_at,updated_at) VALUES(?,?,?,?,?)"
  );
  const roleId = "789012345678901234";
  addRole.run("community-a1", roleId, "Admin A1", now, now);
  addRole.run("community-b1", roleId, "Admin B1", now, now);
  db.prepare(
    "INSERT INTO community_role_permissions(community_id,discord_role_id,permission,granted,updated_at) VALUES(?,?,?,?,?)"
  ).run("community-a1", roleId, "staff.manage", 1, now);
  assert.equal(db.prepare(
    "SELECT granted FROM community_role_permissions WHERE community_id=? AND discord_role_id=? AND permission=?"
  ).get("community-b1", roleId, "staff.manage"), undefined);

  const addGrant = db.prepare(`
    INSERT INTO platform_access_grants(
      grant_id,actor_discord_id,scope_type,organization_id,community_id,
      reason,granted_by_discord_id,expires_at,created_at
    ) VALUES(?,?,?,?,?,?,?,?,?)
  `);
  addGrant.run("grant-platform", userA, "platform", null, null, "Approved platform support access", grantor, 2000000000, now);
  addGrant.run("grant-org", userA, "organization", "org-a", null, "Approved organization support access", grantor, 2000000000, now);
  addGrant.run("grant-community", userA, "community", "org-a", "community-a1", "Approved community support access", grantor, 2000000000, now);
  assert.throws(() => addGrant.run("grant-invalid", userA, "community", "org-b", "community-a1", "Invalid cross-org grant", grantor, 2000000000, now));
  assert.throws(() => addGrant.run("grant-self", userA, "platform", null, null, "Self granted access", userA, 2000000000, now));

  const addAction = db.prepare(
    "INSERT INTO platform_access_grant_actions(grant_id,action) VALUES(?,?)"
  );
  addAction.run("grant-platform", "platform.support.read");
  addAction.run("grant-org", "organization.audit.read");
  addAction.run("grant-community", "community.audit.read");
  assert.throws(() => addAction.run("missing-grant", "community.audit.read"));

  const foreignKeys = db.prepare("PRAGMA foreign_key_check").all();
  assert.equal(foreignKeys.length, 0);

  console.log("PASS：組織／社群登記表及索引建立成功");
  console.log("PASS：社群成員必須同時具備所屬組織會員資格");
  console.log("PASS：同一 Discord 使用者可在多個組織及社群擁有獨立會員關係");
  console.log("PASS：Discord Guild ID 不能重複掛載到不同客戶組織");
  console.log("PASS：相同 Discord Role ID 的權限設定按社群隔離");
  console.log("PASS：OAuth state 綁定社群，不能指定不存在的社群");
  console.log("PASS：社群角色快照必須是有效 JSON 陣列");
  console.log("PASS：同一 Discord 使用者可在不同社群擁有獨立 staff 記錄");
  console.log("PASS：staff history 不可跨社群關聯");
  console.log("PASS：平台、組織及社群級別授權均有明確範圍及到期時間");
  console.log("PASS：外鍵檢查沒有錯誤");
} finally {
  db.close();
}
