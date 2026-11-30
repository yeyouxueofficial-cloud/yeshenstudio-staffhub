import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { provisionCommunityMembership } from "../src/platform/community-membership-provisioner.js";

const raw = new DatabaseSync(":memory:");
raw.exec("PRAGMA foreign_keys = ON");
for (const migration of [
  "0001_initial.sql",
  "0023_platform_tenancy.sql",
  "0024_community_staff_identity.sql",
  "0025_organization_onboarding.sql",
  "0026_invitation_lifecycle_and_issuer_scope.sql"
]) raw.exec(readFileSync(`migrations/${migration}`, "utf8"));

const db = {
  prepare(sql) {
    return {
      bind(...values) {
        const statement = raw.prepare(sql);
        return {
          first: async () => statement.get(...values) ?? null,
          run: async () => statement.run(...values)
        };
      }
    };
  }
};

try {
  const nowISO = "2026-12-01T00:00:00+00:00";
  const nowSeconds = Math.floor(Date.now() / 1000);
  const actorId = "123456789012345678";
  const outsiderId = "234567890123456789";
  const roleId = "345678901234567890";
  const addOrg = raw.prepare(
    "INSERT INTO organizations(organization_id,slug,display_name,created_at,updated_at) VALUES(?,?,?,?,?)"
  );
  addOrg.run("org-a", "org-a", "Organization A", nowISO, nowISO);
  addOrg.run("org-b", "org-b", "Organization B", nowISO, nowISO);

  const addOrgMember = raw.prepare(
    "INSERT INTO organization_memberships(organization_id,discord_user_id,created_at,updated_at) VALUES(?,?,?,?)"
  );
  addOrgMember.run("org-a", actorId, nowISO, nowISO);
  addOrgMember.run("org-b", outsiderId, nowISO, nowISO);

  raw.prepare(
    "INSERT INTO communities(community_id,organization_id,discord_guild_id,display_name,created_at,updated_at) VALUES(?,?,?,?,?,?)"
  ).run("community-a", "org-a", "456789012345678901", "Community A", nowISO, nowISO);

  raw.prepare(
    "INSERT INTO community_roles(community_id,discord_role_id,display_name,rank,created_at,updated_at) VALUES(?,?,?,?,?,?)"
  ).run("community-a", roleId, "Staff", 300, nowISO, nowISO);
  raw.prepare(
    "INSERT INTO community_role_permissions(community_id,discord_role_id,permission,granted,updated_at) VALUES(?,?,?,?,?)"
  ).run("community-a", roleId, "staff.view", 1, nowISO);

  const input = {
    communityId: "community-a",
    user: {
      id: actorId,
      username: "staff-user",
      global_name: "Staff User",
      avatar: "avatarhash"
    },
    member: { roleIds: [roleId, roleId], nickname: "Guild Nick" },
    nowISO,
    nowSeconds
  };

  const provisioned = await provisionCommunityMembership(db, input);
  assert.equal(provisioned.ok, true);
  assert.equal(provisioned.organizationId, "org-a");
  assert.equal(provisioned.permissionVersion, 1);
  assert.equal(provisioned.staffEnabled, true);
  assert.deepEqual(provisioned.roleIds, [roleId]);

  const membership = raw.prepare(
    "SELECT status,permission_version,discord_role_ids_json,roles_verified_at FROM community_memberships WHERE community_id=? AND discord_user_id=?"
  ).get("community-a", actorId);
  assert.equal(membership.status, "active");
  assert.equal(membership.permission_version, 1);
  assert.equal(membership.discord_role_ids_json, JSON.stringify([roleId]));
  assert.equal(membership.roles_verified_at, nowSeconds);

  const staff = raw.prepare(
    "SELECT username,global_name,nickname,role_title,rank,can_manage,status FROM community_staff WHERE community_id=? AND discord_id=?"
  ).get("community-a", actorId);
  assert.equal(staff.username, "staff-user");
  assert.equal(staff.nickname, "Guild Nick");
  assert.equal(staff.role_title, "Staff");
  assert.equal(staff.rank, 300);
  assert.equal(staff.can_manage, 0);
  assert.equal(staff.status, "active");
  const initialHistory = raw.prepare(
    "SELECT action FROM community_staff_history WHERE community_id=? AND staff_discord_id=?"
  ).all("community-a", actorId);
  assert.deepEqual(initialHistory.map(row => row.action), ["role_sync"]);

  const sameRoles = await provisionCommunityMembership(db, {
    ...input,
    nowISO: "2026-12-01T00:01:00+00:00",
    nowSeconds: nowSeconds + 60,
    member: { roleIds: [roleId], nickname: "Guild Nick 2" }
  });
  assert.equal(sameRoles.permissionVersion, 1, "same roles must not increment permission version");
  assert.equal(raw.prepare(
    "SELECT COUNT(*) AS count FROM community_staff_history WHERE community_id=? AND staff_discord_id=?"
  ).get("community-a", actorId).count, 1, "unchanged roles must not create duplicate history");

  const noStaffRole = await provisionCommunityMembership(db, {
    ...input,
    nowISO: "2026-12-01T00:02:00+00:00",
    nowSeconds: nowSeconds + 120,
    member: { roleIds: [], nickname: null }
  });
  assert.equal(noStaffRole.permissionVersion, 2);
  assert.equal(noStaffRole.staffEnabled, false);
  assert.equal(raw.prepare(
    "SELECT status FROM community_staff WHERE community_id=? AND discord_id=?"
  ).get("community-a", actorId).status, "inactive");
  const historyAfterRemoval = raw.prepare(
    "SELECT action FROM community_staff_history WHERE community_id=? AND staff_discord_id=? ORDER BY id"
  ).all("community-a", actorId);
  assert.deepEqual(historyAfterRemoval.map(row => row.action), ["role_sync", "staff_access_revoked"]);

  const outsider = await provisionCommunityMembership(db, {
    ...input,
    user: { id: outsiderId, username: "outsider" }
  });
  assert.deepEqual(outsider, { ok: false, reason: "organization_membership_required" });

  raw.prepare("UPDATE organizations SET status='suspended' WHERE organization_id='org-a'").run();
  const suspended = await provisionCommunityMembership(db, input);
  assert.deepEqual(suspended, { ok: false, reason: "community_unavailable" });

  console.log("PASS：只在有效組織會員及有效社群下建立社群會員");
  console.log("PASS：角色快照核實時間及權限版本正確更新");
  console.log("PASS：只有明確授予 staff.view 的角色才建立 active staff 記錄");
  console.log("PASS：can_manage 永遠不會由登入流程授予");
  console.log("PASS：角色移除會撤銷 staff 名冊狀態及遞增 permission_version");
} finally {
  raw.close();
}
