import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import {
  acceptCommunityInvitation,
  acceptOrganizationInvitation,
  consumePlatformInvitationOAuthState,
  findPendingInvitationByState,
  findPendingInvitationByToken,
  savePlatformInvitationOAuthState,
  savePlatformLoginOAuthState,
  consumePlatformLoginOAuthState,
  createPlatformSessionForMember
} from "../src/platform/invitation-oauth.js";
import { resolvePlatformSession } from "../src/platform/platform-session.js";
import { listAvailableWorkspaces, resolveTenantContext } from "../src/platform/tenant-resolver.js";

const actorA = "123456789012345678";
const actorB = "234567890123456789";
const actorC = "345678901234567890";
const actorD = "456789012345678901";
const guildId = "567890123456789012";
const roleId = "678901234567890123";

function createDatabase() {
  const raw = new DatabaseSync(":memory:");
  raw.exec("PRAGMA foreign_keys = ON");
  for (const file of [
    "migrations/0001_initial.sql",
    "migrations/0008_v038_session_security.sql",
    "migrations/0023_platform_tenancy.sql",
    "migrations/0024_community_staff_identity.sql",
    "migrations/0025_organization_onboarding.sql",
    "migrations/0026_invitation_lifecycle_and_issuer_scope.sql",
    "migrations/0027_organization_invitation_issuer_scope.sql",
    "migrations/0028_invitation_lifecycle_guards.sql",
    "migrations/0029_community_staff_sync_locks.sql",
    "migrations/0030_community_staff_sync_stage.sql",
    "migrations/0031_platform_invitation_oauth_states.sql",
    "migrations/0032_platform_login_oauth_states.sql"
  ]) raw.exec(readFileSync(file, "utf8"));

  let batchTail = Promise.resolve();
  const db = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            run: async () => {
              const result = raw.prepare(sql).run(...values);
              return { meta: { changes: Number(result.changes) } };
            },
            first: async () => raw.prepare(sql).get(...values) ?? null,
            all: async () => ({ results: raw.prepare(sql).all(...values) })
          };
        }
      };
    },
    batch(statements) {
      const current = batchTail.then(async () => {
        raw.exec("BEGIN IMMEDIATE");
        try {
          const results = [];
          for (const statement of statements) results.push(await statement.run());
          raw.exec("COMMIT");
          return results;
        } catch (error) {
          raw.exec("ROLLBACK");
          throw error;
        }
      });
      batchTail = current.catch(() => {});
      return current;
    }
  };
  return { raw, db };
}

async function testOrganizationInvitation() {
  const { raw, db } = createDatabase();
  const nowSeconds = Math.floor(Date.now() / 1000);
  const timestamp = new Date(nowSeconds * 1000).toISOString();
  const tokenHash = "a".repeat(64);
  const sessionHash = "b".repeat(64);
  const stateHash = "c".repeat(64);
  const browserHash = "d".repeat(64);
  try {
    raw.prepare(
      "INSERT INTO organizations(organization_id,slug,display_name,created_at,updated_at) VALUES(?,?,?,?,?)"
    ).run("org-a", "org-a", "Organization A", timestamp, timestamp);
    raw.prepare(
      "INSERT INTO organization_memberships(organization_id,discord_user_id,created_at,updated_at) VALUES(?,?,?,?)"
    ).run("org-a", actorA, timestamp, timestamp);
    raw.prepare(`
      INSERT INTO organization_invitations(
        invitation_id,organization_id,invitee_discord_id,membership_role,token_hash,
        invited_by_discord_id,expires_at,created_at
      ) VALUES(?,?,?,?,?,?,?,?)
    `).run("org-invite-1", "org-a", actorB, "admin", tokenHash, actorA, nowSeconds + 3600, timestamp);

    const invitation = await findPendingInvitationByToken(db, tokenHash, nowSeconds);
    assert.equal(invitation.type, "organization");
    assert.equal(invitation.invitee_discord_id, actorB);

    assert.equal(await savePlatformInvitationOAuthState(db, {
      stateHash, browserNonceHash: browserHash, invitation, nowSeconds
    }), true);
    assert.equal(await consumePlatformInvitationOAuthState(db, {
      stateHash, browserNonceHash: "e".repeat(64), nowSeconds
    }), null, "wrong browser nonce must not consume the state");
    const consumed = await consumePlatformInvitationOAuthState(db, {
      stateHash, browserNonceHash: browserHash, nowSeconds
    });
    assert.equal(consumed.invitation_type, "organization");
    assert.equal(consumed.token_hash, tokenHash);
    assert.equal(await consumePlatformInvitationOAuthState(db, {
      stateHash, browserNonceHash: browserHash, nowSeconds
    }), null, "OAuth state must be one-time");

    assert.equal(await findPendingInvitationByState(db, consumed, actorC, nowSeconds), null);
    const verifiedInvitation = await findPendingInvitationByState(db, consumed, actorB, nowSeconds);
    assert.ok(verifiedInvitation);

    const accepted = await acceptOrganizationInvitation(db, {
      invitation: verifiedInvitation,
      actorId: actorB,
      sessionTokenHash: sessionHash,
      sessionExpiresAt: nowSeconds + 12 * 3600,
      nowSeconds,
      nowISO: timestamp
    });
    assert.equal(accepted, true);

    const membership = raw.prepare(
      "SELECT membership_role,status FROM organization_memberships WHERE organization_id=? AND discord_user_id=?"
    ).get("org-a", actorB);
    assert.equal(membership.status, "active");
    assert.equal(membership.membership_role, "member", "an invitation must not auto-grant admin");

    assert.equal(raw.prepare(
      "SELECT COUNT(*) AS n FROM organization_role_permissions WHERE organization_id=? AND membership_role='member' AND granted=1"
    ).get("org-a").n, 0, "membership must not create permission grants");
    assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM staff WHERE discord_id=?").get(actorB).n, 0,
      "platform onboarding must not create a legacy staff row");
    assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM sessions WHERE token_hash=?").get(sessionHash).n, 1);

    const workspaces = await listAvailableWorkspaces(db, actorB);
    assert.equal(workspaces.length, 1);
    assert.equal(workspaces[0].organizationId, "org-a");
    assert.equal(workspaces[0].communities.length, 0,
      "organization-only invitations must appear even without an assigned community");

    const session = await resolvePlatformSession(db, { tokenHash: sessionHash, nowSeconds });
    assert.equal(session.actorId, actorB);

    const loginStateHash = "e".repeat(64);
    const loginBrowserHash = "f".repeat(64);
    assert.equal(await savePlatformLoginOAuthState(db, {
      stateHash: loginStateHash,
      browserNonceHash: loginBrowserHash,
      nowSeconds
    }), true);
    assert.equal(await consumePlatformLoginOAuthState(db, {
      stateHash: loginStateHash,
      browserNonceHash: "0".repeat(64),
      nowSeconds
    }), null);
    assert.ok(await consumePlatformLoginOAuthState(db, {
      stateHash: loginStateHash,
      browserNonceHash: loginBrowserHash,
      nowSeconds
    }));
    assert.equal(await consumePlatformLoginOAuthState(db, {
      stateHash: loginStateHash,
      browserNonceHash: loginBrowserHash,
      nowSeconds
    }), null, "returning-member login state must also be one-time");

    const returningSessionHash = "9".repeat(64);
    assert.equal(await createPlatformSessionForMember(db, {
      actorId: actorB,
      sessionTokenHash: returningSessionHash,
      sessionExpiresAt: nowSeconds + 12 * 3600,
      nowSeconds
    }), true);
    assert.equal(await createPlatformSessionForMember(db, {
      actorId: actorC,
      sessionTokenHash: "0".repeat(64),
      sessionExpiresAt: nowSeconds + 12 * 3600,
      nowSeconds
    }), false, "non-members must not receive a platform session");
    assert.equal((await resolvePlatformSession(db, {
      tokenHash: returningSessionHash, nowSeconds
    })).actorId, actorB);

    const replay = await acceptOrganizationInvitation(db, {
      invitation: verifiedInvitation,
      actorId: actorB,
      sessionTokenHash: "f".repeat(64),
      sessionExpiresAt: nowSeconds + 12 * 3600,
      nowSeconds,
      nowISO: timestamp
    });
    assert.equal(replay, false);
    assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM sessions").get().n, 2);

    raw.prepare(`
      INSERT INTO organization_invitations(
        invitation_id,organization_id,invitee_discord_id,membership_role,token_hash,
        invited_by_discord_id,expires_at,created_at
      ) VALUES(?,?,?,?,?,?,?,?)
    `).run("org-invite-expired", "org-a", actorC, "member", "1".repeat(64), actorA, nowSeconds - 1, timestamp);
    assert.equal(await findPendingInvitationByToken(db, "1".repeat(64), nowSeconds), null);
    raw.prepare(
      "UPDATE organization_invitations SET status='expired',closed_at=? WHERE invitation_id=?"
    ).run(timestamp, "org-invite-expired");

    raw.prepare(`
      INSERT INTO organization_invitations(
        invitation_id,organization_id,invitee_discord_id,membership_role,token_hash,
        invited_by_discord_id,expires_at,created_at
      ) VALUES(?,?,?,?,?,?,?,?)
    `).run("org-invite-revoked", "org-a", actorC, "member", "2".repeat(64), actorA, nowSeconds + 3600, timestamp);
    raw.prepare(
      "UPDATE organization_invitations SET status='revoked',closed_at=? WHERE invitation_id=?"
    ).run(timestamp, "org-invite-revoked");
    assert.equal(await findPendingInvitationByToken(db, "2".repeat(64), nowSeconds), null);

    raw.prepare(`
      INSERT INTO organization_invitations(
        invitation_id,organization_id,invitee_discord_id,membership_role,token_hash,
        invited_by_discord_id,expires_at,created_at
      ) VALUES(?,?,?,?,?,?,?,?)
    `).run("org-invite-concurrent", "org-a", actorC, "member", "7".repeat(64), actorA, nowSeconds + 3600, timestamp);
    const concurrentInvite = await findPendingInvitationByToken(db, "7".repeat(64), nowSeconds);
    await savePlatformInvitationOAuthState(db, {
      stateHash: "8".repeat(64), browserNonceHash: "9".repeat(64),
      invitation: concurrentInvite, nowSeconds
    });
    await savePlatformInvitationOAuthState(db, {
      stateHash: "a".repeat(64), browserNonceHash: "b".repeat(64),
      invitation: concurrentInvite, nowSeconds
    });
    const stateOne = await consumePlatformInvitationOAuthState(db, {
      stateHash: "8".repeat(64), browserNonceHash: "9".repeat(64), nowSeconds
    });
    const stateTwo = await consumePlatformInvitationOAuthState(db, {
      stateHash: "a".repeat(64), browserNonceHash: "b".repeat(64), nowSeconds
    });
    const invitationOne = await findPendingInvitationByState(db, stateOne, actorC, nowSeconds);
    const invitationTwo = await findPendingInvitationByState(db, stateTwo, actorC, nowSeconds);
    const concurrentResults = await Promise.all([
      acceptOrganizationInvitation(db, {
        invitation: invitationOne, actorId: actorC, sessionTokenHash: "c".repeat(64),
        sessionExpiresAt: nowSeconds + 12 * 3600, nowSeconds, nowISO: timestamp
      }),
      acceptOrganizationInvitation(db, {
        invitation: invitationTwo, actorId: actorC, sessionTokenHash: "d".repeat(64),
        sessionExpiresAt: nowSeconds + 12 * 3600, nowSeconds, nowISO: timestamp
      })
    ]);
    assert.equal(concurrentResults.filter(Boolean).length, 1,
      "only one of two concurrent invitation acceptances may succeed");
    assert.equal(raw.prepare(
      "SELECT COUNT(*) AS n FROM organization_memberships WHERE organization_id=? AND discord_user_id=?"
    ).get("org-a", actorC).n, 1);
    assert.equal(raw.prepare(
      "SELECT COUNT(*) AS n FROM sessions WHERE discord_id=?"
    ).get(actorC).n, 1);

    const expiredStateHash = "3".repeat(64);
    await savePlatformInvitationOAuthState(db, {
      stateHash: expiredStateHash,
      browserNonceHash: "4".repeat(64),
      invitation,
      nowSeconds
    });
    assert.equal(await consumePlatformInvitationOAuthState(db, {
      stateHash: expiredStateHash,
      browserNonceHash: "4".repeat(64),
      nowSeconds: nowSeconds + 601
    }), null);

    console.log("PASS：OAuth state 綁定瀏覽器 nonce、限時及一次性消耗");
    console.log("PASS：邀請只接受指定 Discord 帳戶，錯誤帳戶不能消耗會員資格");
    console.log("PASS：邀請接受與平台 Session 建立原子完成");
    console.log("PASS：組織邀請即使標記 admin，接受後亦只建立 member，沒有自動權限");
    console.log("PASS：平台帳戶不依賴舊版 staff 資料列");
    console.log("PASS：回訪會員可使用獨立一次性 OAuth state 登入，非會員無法建立 Session");
    console.log("PASS：邀請重放、撤銷、過期及 OAuth state 過期均拒絕");
    console.log("PASS：兩個有效 OAuth 流程同時接受同一邀請時，只能建立一個會員及 Session");
  } finally {
    raw.close();
  }
}

async function testCommunityInvitation() {
  const { raw, db } = createDatabase();
  const nowSeconds = Math.floor(Date.now() / 1000);
  const timestamp = new Date(nowSeconds * 1000).toISOString();
  const tokenHash = "5".repeat(64);
  const sessionHash = "6".repeat(64);
  try {
    raw.prepare(
      "INSERT INTO organizations(organization_id,slug,display_name,created_at,updated_at) VALUES(?,?,?,?,?)"
    ).run("org-a", "org-a", "Organization A", timestamp, timestamp);
    for (const actorId of [actorA, actorB]) {
      raw.prepare(
        "INSERT INTO organization_memberships(organization_id,discord_user_id,created_at,updated_at) VALUES(?,?,?,?)"
      ).run("org-a", actorId, timestamp, timestamp);
    }
    raw.prepare(
      "INSERT INTO communities(community_id,organization_id,discord_guild_id,display_name,created_at,updated_at) VALUES(?,?,?,?,?,?)"
    ).run("community-a", "org-a", guildId, "Community A", timestamp, timestamp);
    raw.prepare(
      "INSERT INTO community_roles(community_id,discord_role_id,display_name,rank,created_at,updated_at) VALUES(?,?,?,?,?,?)"
    ).run("community-a", roleId, "Moderator", 200, timestamp, timestamp);
    raw.prepare(
      "INSERT INTO community_role_permissions(community_id,discord_role_id,permission,granted,updated_by_discord_id,updated_at) VALUES(?,?,?,?,?,?)"
    ).run("community-a", roleId, "staff.view", 1, actorA, timestamp);
    raw.prepare(`
      INSERT INTO community_invitations(
        invitation_id,organization_id,community_id,invitee_discord_id,token_hash,
        invited_by_discord_id,expires_at,created_at
      ) VALUES(?,?,?,?,?,?,?,?)
    `).run("community-invite-1", "org-a", "community-a", actorB, tokenHash, actorA, nowSeconds + 3600, timestamp);

    const invitation = await findPendingInvitationByToken(db, tokenHash, nowSeconds);
    assert.equal(invitation.type, "community");
    assert.equal(invitation.discord_guild_id, guildId);
    const accepted = await acceptCommunityInvitation(db, {
      invitation,
      actorId: actorB,
      roleIds: [guildId, roleId, roleId],
      nickname: "Example",
      sessionTokenHash: sessionHash,
      sessionExpiresAt: nowSeconds + 12 * 3600,
      nowSeconds,
      nowISO: timestamp
    });
    assert.equal(accepted, true);

    const membership = raw.prepare(`
      SELECT status,discord_role_ids_json,roles_checked_at,roles_verified_at
      FROM community_memberships WHERE community_id=? AND discord_user_id=?
    `).get("community-a", actorB);
    assert.equal(membership.status, "active");
    assert.deepEqual(JSON.parse(membership.discord_role_ids_json), [guildId, roleId].sort());
    assert.equal(membership.roles_checked_at, nowSeconds);
    assert.equal(membership.roles_verified_at, nowSeconds);

    const workspaces = await listAvailableWorkspaces(db, actorB);
    assert.equal(workspaces.length, 1);
    assert.equal(workspaces[0].communities.length, 1);
    assert.equal(workspaces[0].communities[0].communityId, "community-a");

    const resolved = await resolveTenantContext(db, {
      actorId: actorB, sessionId: sessionHash, communityId: "community-a", nowSeconds
    });
    assert.ok(resolved);
    assert.deepEqual(resolved.permissions, ["staff.view"]);
    assert.equal(raw.prepare(
      "SELECT COUNT(*) AS n FROM community_staff WHERE community_id=? AND discord_id=?"
    ).get("community-a", actorB).n, 0,
    "community invite must not auto-create a staff record or role grant");
    assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM sessions WHERE token_hash=?").get(sessionHash).n, 1);

    console.log("PASS：社群邀請必須有有效組織會員及有效 Discord 社群身分");
    console.log("PASS：社群會員角色快照只取自已核實的 Discord OAuth 回應");
    console.log("PASS：有效角色權限由既有社群角色映射決定，不由邀請自動授予");
  } finally {
    raw.close();
  }
}

await testOrganizationInvitation();
await testCommunityInvitation();
