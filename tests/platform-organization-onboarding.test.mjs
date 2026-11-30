import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

const db = new DatabaseSync(":memory:");
db.exec("PRAGMA foreign_keys = ON");
try {
  for (const migration of [
    "0001_initial.sql",
    "0023_platform_tenancy.sql",
    "0024_community_staff_identity.sql",
    "0025_organization_onboarding.sql",
    "0026_invitation_lifecycle_and_issuer_scope.sql",
    "0027_organization_invitation_issuer_scope.sql",
    "0028_invitation_lifecycle_guards.sql"
  ]) db.exec(readFileSync(`migrations/${migration}`, "utf8"));

  const now = "2026-12-01T00:00:00+00:00";
  const actorA = "123456789012345678";
  const actorB = "234567890123456789";
  const actorC = "345678901234567890";
  const actorD = "456789012345678901";
  const addOrg = db.prepare(
    "INSERT INTO organizations(organization_id,slug,display_name,created_at,updated_at) VALUES(?,?,?,?,?)"
  );
  addOrg.run("org-a", "org-a", "Organization A", now, now);
  addOrg.run("org-b", "org-b", "Organization B", now, now);

  const addMember = db.prepare(
    "INSERT INTO organization_memberships(organization_id,discord_user_id,created_at,updated_at) VALUES(?,?,?,?)"
  );
  addMember.run("org-a", actorA, now, now);
  addMember.run("org-b", actorB, now, now);
  addMember.run("org-a", actorC, now, now);
  addMember.run("org-b", actorD, now, now);

  const addCommunity = db.prepare(
    "INSERT INTO communities(community_id,organization_id,discord_guild_id,display_name,created_at,updated_at) VALUES(?,?,?,?,?,?)"
  );
  addCommunity.run("community-a", "org-a", "345678901234567890", "Community A", now, now);
  addCommunity.run("community-b", "org-b", "456789012345678901", "Community B", now, now);

  const addPermission = db.prepare(
    "INSERT INTO organization_role_permissions(organization_id,membership_role,permission,granted,updated_by_discord_id,updated_at) VALUES(?,?,?,?,?,?)"
  );
  addPermission.run("org-a", "admin", "organization.members.invite", 1, actorA, now);
  addPermission.run("org-a", "member", "organization.members.invite", 0, actorA, now);
  addPermission.run("org-b", "admin", "organization.members.invite", 0, actorB, now);

  assert.equal(db.prepare(
    "SELECT granted FROM organization_role_permissions WHERE organization_id=? AND membership_role=? AND permission=?"
  ).get("org-a", "admin", "organization.members.invite").granted, 1);
  assert.equal(db.prepare(
    "SELECT granted FROM organization_role_permissions WHERE organization_id=? AND membership_role=? AND permission=?"
  ).get("org-b", "admin", "organization.members.invite").granted, 0);
  assert.equal(db.prepare(
    "SELECT granted FROM organization_role_permissions WHERE organization_id=? AND membership_role=? AND permission=?"
  ).get("org-a", "member", "organization.members.invite").granted, 0);
  assert.equal(db.prepare(
    "SELECT granted FROM organization_role_permissions WHERE organization_id=? AND membership_role=? AND permission=?"
  ).get("org-b", "member", "organization.members.invite"), undefined);

  const addOrgInvite = db.prepare(`
    INSERT INTO organization_invitations(
      invitation_id,organization_id,invitee_discord_id,membership_role,token_hash,
      invited_by_discord_id,expires_at,created_at
    ) VALUES(?,?,?,?,?,?,?,?)
  `);
  addOrgInvite.run("org-invite-1", "org-a", actorB, "member", "a".repeat(64), actorA, 2000000000, now);
  assert.throws(() => addOrgInvite.run(
    "org-invite-duplicate", "org-a", actorB, "admin", "b".repeat(64), actorA, 2000000000, now
  ), /UNIQUE/i);
  assert.throws(() => addOrgInvite.run(
    "org-invite-owner", "org-a", "567890123456789012", "owner", "c".repeat(64), actorA, 2000000000, now
  ));
  assert.throws(() => addOrgInvite.run(
    "org-invite-self", "org-a", actorA, "member", "d".repeat(64), actorA, 2000000000, now
  ));
  assert.throws(() => addOrgInvite.run(
    "org-invite-bad-token", "org-a", "567890123456789012", "member", "not-a-hash", actorA, 2000000000, now
  ));
  assert.throws(() => addOrgInvite.run(
    "org-invite-foreign-issuer", "org-a", "567890123456789012", "member", "8".repeat(64), actorD, 2000000000, now
  ), /FOREIGN KEY/i);
  assert.throws(() => addOrgInvite.run(
    "org-invite-nonmember-issuer", "org-a", "678901234567890123", "member", "7".repeat(64), "567890123456789012", 2000000000, now
  ), /FOREIGN KEY/i);

  db.prepare(
    "UPDATE organization_invitations SET status='revoked',closed_at=? WHERE invitation_id=?"
  ).run(now, "org-invite-1");
  addOrgInvite.run("org-invite-2", "org-a", actorB, "admin", "e".repeat(64), actorA, 2000000000, now);
  db.prepare("UPDATE organization_invitations SET expires_at=1 WHERE invitation_id=?").run("org-invite-2");
  db.prepare(
    "UPDATE organization_invitations SET status='expired',closed_at=? WHERE invitation_id=?"
  ).run(now, "org-invite-2");
  addOrgInvite.run("org-invite-3", "org-a", actorB, "member", "9".repeat(64), actorA, 2000000000, now);
  db.prepare("UPDATE organization_invitations SET expires_at=1 WHERE invitation_id=?").run("org-invite-3");
  db.prepare(
    "UPDATE organization_invitations SET status='expired',closed_at=? WHERE invitation_id=?"
  ).run(now, "org-invite-3");
  assert.throws(() => db.prepare(
    "UPDATE organization_invitations SET status='accepted',accepted_at=?,closed_at=NULL WHERE invitation_id=?"
  ).run(now, "org-invite-3"), /invalid organization invitation lifecycle transition|CHECK constraint failed/i);
  assert.throws(() => db.prepare(
    "UPDATE organization_invitations SET status='accepted',accepted_at=?,closed_at=NULL WHERE invitation_id=?"
  ).run(now, "org-invite-1"), /invalid organization invitation lifecycle transition|CHECK constraint failed/i);

  const addCommunityInvite = db.prepare(`
    INSERT INTO community_invitations(
      invitation_id,organization_id,community_id,invitee_discord_id,token_hash,
      invited_by_discord_id,expires_at,created_at
    ) VALUES(?,?,?,?,?,?,?,?)
  `);
  addCommunityInvite.run("community-invite-1", "org-a", "community-a", actorA, "f".repeat(64), actorC, 2000000000, now);
  assert.throws(() => addCommunityInvite.run(
    "community-invite-duplicate", "org-a", "community-a", actorA, "1".repeat(64), actorC, 2000000000, now
  ), /UNIQUE/i);
  assert.throws(() => addCommunityInvite.run(
    "community-invite-not-org-member", "org-a", "community-a", actorB, "2".repeat(64), actorC, 2000000000, now
  ));
  assert.throws(() => addCommunityInvite.run(
    "community-invite-wrong-org", "org-b", "community-a", actorB, "3".repeat(64), actorD, 2000000000, now
  ));

  db.prepare(
    "UPDATE community_invitations SET status='accepted',accepted_at=? WHERE invitation_id=?"
  ).run(now, "community-invite-1");
  addCommunityInvite.run("community-invite-2", "org-a", "community-a", actorA, "4".repeat(64), actorC, 2000000000, now);
  db.prepare("UPDATE community_invitations SET expires_at=1 WHERE invitation_id=?").run("community-invite-2");
  db.prepare(
    "UPDATE community_invitations SET status='expired',closed_at=? WHERE invitation_id=?"
  ).run(now, "community-invite-2");
  assert.throws(() => db.prepare(
    "UPDATE community_invitations SET status='accepted',accepted_at=?,closed_at=NULL WHERE invitation_id=?"
  ).run(now, "community-invite-2"), /invalid community invitation lifecycle transition/i);


  assert.equal(db.prepare("PRAGMA foreign_key_check").all().length, 0);
  console.log("PASS：組織權限按 organization_id 獨立設定，預設沒有授權");
  console.log("PASS：組織邀請只接受明確 Discord 帳戶，不能直接邀請 owner");
  console.log("PASS：組織邀請發起人必須是同一組織的有效成員");
  console.log("PASS：邀請 token 只保存雜湊，且同一目標不能同時有多個待處理邀請");
  console.log("PASS：社群邀請要求目標已是所屬組織會員");
  console.log("PASS：社群邀請的 community_id 與 organization_id 必須匹配");
  console.log("PASS：已接受或撤銷邀請後可重新建立邀請");
  console.log("PASS：已過期或已撤銷組織邀請不能轉為已接受");
  console.log("PASS：已過期社群邀請不能轉為已接受");
} finally {
  db.close();
}
