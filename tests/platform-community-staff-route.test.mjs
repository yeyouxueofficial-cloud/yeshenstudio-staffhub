import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { handlePlatformTenantRoutes } from "../src/platform/tenant-routes.js";

const raw = new DatabaseSync(":memory:");
raw.exec("PRAGMA foreign_keys = ON");
raw.exec(readFileSync("migrations/0001_initial.sql", "utf8"));
raw.exec(readFileSync("migrations/0023_platform_tenancy.sql", "utf8"));
raw.exec(readFileSync("migrations/0024_community_staff_identity.sql", "utf8"));

const db = {
  prepare(sql) {
    return {
      bind(...values) {
        return {
          first: async () => raw.prepare(sql).get(...values) ?? null,
          all: async () => ({ results: raw.prepare(sql).all(...values) })
        };
      }
    };
  }
};

try {
  const now = "2026-12-01T00:00:00+00:00";
  const verifiedAt = Math.floor(Date.now() / 1000);
  const actorId = "123456789012345678";
  const otherActorId = "234567890123456789";
  const memberAId = "890123456789012345";
  const roleA = "345678901234567890";
  const roleB = "456789012345678901";
  const session = { actorId, sessionId: "session:staff-route" };

  const addOrg = raw.prepare(
    "INSERT INTO organizations(organization_id,slug,display_name,created_at,updated_at) VALUES(?,?,?,?,?)"
  );
  addOrg.run("org-a", "org-a", "Organization A", now, now);
  addOrg.run("org-b", "org-b", "Organization B", now, now);

  const addOrgMember = raw.prepare(
    "INSERT INTO organization_memberships(organization_id,discord_user_id,created_at,updated_at) VALUES(?,?,?,?)"
  );
  addOrgMember.run("org-a", actorId, now, now);
  addOrgMember.run("org-b", otherActorId, now, now);
  addOrgMember.run("org-a", memberAId, now, now);

  const addCommunity = raw.prepare(
    "INSERT INTO communities(community_id,organization_id,discord_guild_id,display_name,created_at,updated_at) VALUES(?,?,?,?,?,?)"
  );
  addCommunity.run("community-a1", "org-a", "567890123456789012", "Community A1", now, now);
  addCommunity.run("community-a2", "org-a", "678901234567890123", "Community A2", now, now);
  addCommunity.run("community-b1", "org-b", "789012345678901234", "Community B1", now, now);

  const addMembership = raw.prepare(
    "INSERT INTO community_memberships(community_id,organization_id,discord_user_id,discord_role_ids_json,roles_verified_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?)"
  );
  addMembership.run("community-a1", "org-a", actorId, JSON.stringify([roleA]), verifiedAt, now, now);
  addMembership.run("community-a1", "org-a", memberAId, "[]", verifiedAt, now, now);
  addMembership.run("community-a2", "org-a", actorId, "[]", verifiedAt, now, now);
  addMembership.run("community-b1", "org-b", otherActorId, JSON.stringify([roleB]), verifiedAt, now, now);

  const addRole = raw.prepare(
    "INSERT INTO community_roles(community_id,discord_role_id,display_name,created_at,updated_at) VALUES(?,?,?,?,?)"
  );
  addRole.run("community-a1", roleA, "Operator A1", now, now);
  addRole.run("community-b1", roleB, "Moderator B1", now, now);

  raw.prepare(
    "INSERT INTO community_role_permissions(community_id,discord_role_id,permission,granted,updated_at) VALUES(?,?,?,?,?)"
  ).run("community-a1", roleA, "staff.view", 1, now);
  raw.prepare(
    "INSERT INTO community_role_permissions(community_id,discord_role_id,permission,granted,updated_at) VALUES(?,?,?,?,?)"
  ).run("community-b1", roleB, "staff.view", 1, now);

  const addStaff = raw.prepare(`
    INSERT INTO community_staff(
      community_id,discord_id,username,role_ids_json,role_title,rank,can_manage,
      first_seen_at,last_seen_at,presence_status,presence_hidden
    ) VALUES(?,?,?,?,?,?,?,?,?,?,?)
  `);
  addStaff.run("community-a1", actorId, "actor-a", JSON.stringify([roleA]), "Operator", 600, 1, now, now, "online", 0);
  addStaff.run("community-a1", memberAId, "member-a", "[]", "Member", 100, 0, now, now, "offline", 0);
  addStaff.run("community-a2", actorId, "marker-only", "[]", "Operator label", 600, 1, now, now, "online", 0);
  addStaff.run("community-b1", otherActorId, "other-b", JSON.stringify([roleB]), "Moderator", 200, 0, now, now, "online", 0);

  const addHistory = raw.prepare(
    "INSERT INTO community_staff_history(community_id,staff_discord_id,action,old_value,new_value,actor_discord_id,created_at) VALUES(?,?,?,?,?,?,?)"
  );
  addHistory.run("community-a1", actorId, "role_verified", "member", "operator", actorId, now);
  addHistory.run("community-b1", otherActorId, "other_tenant_change", null, "moderator", otherActorId, now);

  const listA = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/staff", {
      headers: { Cookie: "ng_community=community-a1" }
    }),
    { DB: db }, session, true
  );
  assert.equal(listA.status, 200);
  const bodyA = await listA.json();
  assert.equal(bodyA.tenant.communityId, "community-a1");
  assert.deepEqual(bodyA.staff.map(item => item.username), ["actor-a", "member-a"]);
  assert.equal(bodyA.staff.some(item => item.username === "other-b"), false);
  assert.equal("canManage" in bodyA.staff[0], false);
  assert.equal("presenceStatus" in bodyA.staff[0], false);

  const crossTenant = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/staff", {
      headers: { Cookie: "ng_community=community-b1" }
    }),
    { DB: db }, session, true
  );
  assert.equal(crossTenant.status, 403);
  assert.match(crossTenant.headers.get("set-cookie"), /Max-Age=0/);

  const markerOnly = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/staff", {
      headers: { Cookie: "ng_community=community-a2" }
    }),
    { DB: db }, session, true
  );
  assert.equal(markerOnly.status, 403, "can_manage display metadata must not grant staff.view");

  const detailA = await handlePlatformTenantRoutes(
    new Request(`https://staffhub.example/api/platform/community/staff/${actorId}`, {
      headers: { Cookie: "ng_community=community-a1" }
    }),
    { DB: db }, session, true
  );
  assert.equal(detailA.status, 200);
  const detailBody = await detailA.json();
  assert.equal(detailBody.staff.discordId, actorId);
  assert.equal(detailBody.history.length, 1);
  assert.equal(detailBody.history[0].action, "role_verified");
  assert.equal("presenceStatus" in detailBody.staff, false);

  const foreignDetail = await handlePlatformTenantRoutes(
    new Request(`https://staffhub.example/api/platform/community/staff/${otherActorId}`, {
      headers: { Cookie: "ng_community=community-a1" }
    }),
    { DB: db }, session, true
  );
  assert.equal(foreignDetail.status, 404);
  assert.equal((await foreignDetail.json()).error, "找不到該社群的工作人員。");

  const noSelection = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/staff"),
    { DB: db }, session, true
  );
  assert.equal(noSelection.status, 409);

  console.log("PASS：staff 名冊查詢始終使用已核實的 community_id");
  console.log("PASS：其他組織的 staff 資料不會出現在目前社群");
  console.log("PASS：can_manage 及 presence 欄位不會被當作權限或洩漏至名冊回應");
  console.log("PASS：未核實會員及沒有 staff.view 權限均被拒絕");
  console.log("PASS：staff 詳情及歷史記錄只會讀取當前社群範圍");
} finally {
  raw.close();
}
