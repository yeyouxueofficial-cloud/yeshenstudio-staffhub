import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import {
  listAvailableTenants,
  resolveTenantContext
} from "../src/platform/tenant-resolver.js";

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
  const actorId = "123456789012345678";
  const otherActorId = "234567890123456789";
  const sessionId = "session:verified-1";
  const roleA = "345678901234567890";
  const roleB = "456789012345678901";

  const addOrg = raw.prepare(
    "INSERT INTO organizations(organization_id,slug,display_name,created_at,updated_at) VALUES(?,?,?,?,?)"
  );
  addOrg.run("org-a", "org-a", "Organization A", now, now);
  addOrg.run("org-b", "org-b", "Organization B", now, now);

  const addOrgMember = raw.prepare(
    "INSERT INTO organization_memberships(organization_id,discord_user_id,created_at,updated_at) VALUES(?,?,?,?)"
  );
  addOrgMember.run("org-a", actorId, now, now);
  addOrgMember.run("org-b", actorId, now, now);
  addOrgMember.run("org-a", otherActorId, now, now);

  const addCommunity = raw.prepare(
    "INSERT INTO communities(community_id,organization_id,discord_guild_id,display_name,created_at,updated_at) VALUES(?,?,?,?,?,?)"
  );
  addCommunity.run("community-a1", "org-a", "567890123456789012", "Community A1", now, now);
  addCommunity.run("community-a2", "org-a", "678901234567890123", "Community A2", now, now);
  addCommunity.run("community-b1", "org-b", "789012345678901234", "Community B1", now, now);

  const verifiedAt = Math.floor(Date.now() / 1000);
  const addMembership = raw.prepare(
    "INSERT INTO community_memberships(community_id,organization_id,discord_user_id,permission_version,discord_role_ids_json,roles_verified_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)"
  );
  addMembership.run("community-a1", "org-a", actorId, 4, JSON.stringify([roleA]), verifiedAt, now, now);
  addMembership.run("community-a2", "org-a", actorId, 2, "[]", verifiedAt, now, now);
  addMembership.run("community-b1", "org-b", actorId, 7, JSON.stringify([roleB]), verifiedAt, now, now);

  const addRole = raw.prepare(
    "INSERT INTO community_roles(community_id,discord_role_id,display_name,created_at,updated_at) VALUES(?,?,?,?,?)"
  );
  addRole.run("community-a1", roleA, "Admin A1", now, now);
  addRole.run("community-b1", roleB, "Moderator B1", now, now);

  const addPermission = raw.prepare(
    "INSERT INTO community_role_permissions(community_id,discord_role_id,permission,granted,updated_at) VALUES(?,?,?,?,?)"
  );
  addPermission.run("community-a1", roleA, "staff.view", 1, now);
  addPermission.run("community-a1", roleA, "staff.manage", 1, now);
  addPermission.run("community-b1", roleB, "staff.view", 1, now);
  addPermission.run("community-b1", roleB, "staff.manage", 0, now);

  // The legacy/display-only can_manage marker must never be treated as a grant.
  raw.prepare(`
    INSERT INTO community_staff(community_id,discord_id,username,role_title,rank,can_manage,first_seen_at,last_seen_at)
    VALUES(?,?,?,?,?,?,?,?)
  `).run("community-a2", actorId, "actor", "Operator label", 600, 1, now, now);

  const a1 = await resolveTenantContext(db, { actorId, sessionId, communityId: "community-a1" });
  assert.equal(a1.context.organizationId, "org-a");
  assert.equal(a1.context.communityId, "community-a1");
  assert.equal(a1.context.permissionVersion, 4);
  assert.deepEqual(new Set(a1.permissions), new Set(["staff.view", "staff.manage"]));
  assert.deepEqual(a1.roleIds, [roleA]);

  const b1 = await resolveTenantContext(db, { actorId, sessionId, communityId: "community-b1" });
  assert.equal(b1.context.organizationId, "org-b");
  assert.deepEqual(new Set(b1.permissions), new Set(["staff.view"]));
  assert.equal(b1.permissions.includes("staff.manage"), false);
  assert.equal(await resolveTenantContext(db, {
    actorId, sessionId, communityId: "community-b1",
    nowSeconds: verifiedAt + 901
  }), null, "role snapshots older than 15 minutes must fail closed");

  const a2 = await resolveTenantContext(db, { actorId, sessionId, communityId: "community-a2" });
  assert.equal(a2.context.communityId, "community-a2");
  assert.deepEqual(a2.permissions, []);
  assert.equal(a2.permissions.includes("staff.manage"), false);

  assert.equal(await resolveTenantContext(db, {
    actorId: otherActorId, sessionId, communityId: "community-a1"
  }), null);
  assert.equal(await resolveTenantContext(db, {
    actorId, sessionId: null, communityId: "community-a1"
  }), null);
  assert.equal(await resolveTenantContext(db, {
    actorId, sessionId, communityId: "community-unknown"
  }), null);
  assert.deepEqual(await listAvailableTenants(db, otherActorId), []);

  const available = await listAvailableTenants(db, actorId);
  assert.equal(available.length, 3);
  assert.equal(available[0].organizationId, "org-a");

  raw.prepare("UPDATE organizations SET status='suspended' WHERE organization_id='org-b'").run();
  assert.equal(await resolveTenantContext(db, {
    actorId, sessionId, communityId: "community-b1"
  }), null);
  assert.equal((await listAvailableTenants(db, actorId)).length, 2);

  raw.prepare("UPDATE communities SET status='suspended' WHERE community_id='community-a2'").run();
  assert.equal(await resolveTenantContext(db, {
    actorId, sessionId, communityId: "community-a2"
  }), null);
  assert.equal((await listAvailableTenants(db, actorId)).length, 1);

  console.log("PASS：租戶選擇只是選擇器，授權由資料庫中的雙層會員關係核實");
  console.log("PASS：同一帳戶在不同組織及社群取得獨立權限集合");
  console.log("PASS：can_manage 顯示標記不能授予任何社群權限");
  console.log("PASS：未加入、已停用及不存在的社群一律拒絕");
  console.log("PASS：租戶列表只顯示有效的組織及社群會員關係");
} finally {
  raw.close();
}
