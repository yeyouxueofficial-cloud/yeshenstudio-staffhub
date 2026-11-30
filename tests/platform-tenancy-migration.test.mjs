import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

const db = new DatabaseSync(":memory:");
db.exec("PRAGMA foreign_keys = ON");

try {
  db.exec(readFileSync("migrations/0023_platform_tenancy.sql", "utf8"));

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
    "platform_access_grant_actions"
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
  console.log("PASS：平台、組織及社群級別授權均有明確範圍及到期時間");
  console.log("PASS：外鍵檢查沒有錯誤");
} finally {
  db.close();
}
