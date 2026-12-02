import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import {
  buildCommunityStaffStageRows,
  collectDiscordGuildMembers,
  syncCommunityStaff
} from "../src/platform/community-staff-sync.js";

const idA = "123456789012345678";
const idB = "234567890123456789";
const idC = "345678901234567890";
const actorId = "456789012345678901";
const guildId = "567890123456789012";
const roleAdmin = "678901234567890123";
const roleMember = "789012345678901234";
const botToken = "test-bot-token-that-is-long-enough";

function makeMember(id, roles, username = "member") {
  return {
    user: { id, username, global_name: username, avatar: null },
    roles,
    nick: null,
    pending: false
  };
}

function response(status, body, headers = {}) {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: name => headers[name.toLowerCase()] || null },
    json: async () => body
  };
}

function createDatabase() {
  const raw = new DatabaseSync(":memory:");
  raw.exec("PRAGMA foreign_keys = ON");
  for (const file of [
    "migrations/0001_initial.sql",
    "migrations/0023_platform_tenancy.sql",
    "migrations/0024_community_staff_identity.sql",
    "migrations/0025_organization_onboarding.sql",
    "migrations/0026_invitation_lifecycle_and_issuer_scope.sql",
    "migrations/0027_organization_invitation_issuer_scope.sql",
    "migrations/0028_invitation_lifecycle_guards.sql",
    "migrations/0029_community_staff_sync_locks.sql",
    "migrations/0030_community_staff_sync_stage.sql"
  ]) raw.exec(readFileSync(file, "utf8"));

  const db = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            run: async () => raw.prepare(sql).run(...values),
            first: async () => raw.prepare(sql).get(...values) ?? null,
            all: async () => ({ results: raw.prepare(sql).all(...values) })
          };
        }
      };
    },
    async batch(statements) {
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
    }
  };
  return { raw, db };
}

async function testDiscordPaginationAndFailures() {
  const firstPage = Array.from({ length: 1000 }, (_, index) =>
    makeMember(String(100000000000000001n + BigInt(index)), [], "page-one")
  );
  const secondPage = [makeMember("100000000000001001", [], "page-two")];
  let calls = 0;
  const paginated = await collectDiscordGuildMembers({
    guildId, botToken,
    fetchImpl: async () => response(200, calls++ === 0 ? firstPage : secondPage)
  });
  assert.equal(paginated.ok, true);
  assert.equal(paginated.members.length, 1001);
  assert.equal(paginated.pages, 2);

  const limited = await collectDiscordGuildMembers({
    guildId, botToken, maxMembers: 1,
    fetchImpl: async () => response(200, [makeMember(idA, []), makeMember(idB, [])])
  });
  assert.equal(limited.ok, false);
  assert.equal(limited.reason, "member_limit_exceeded");

  const rateLimited = await collectDiscordGuildMembers({
    guildId, botToken,
    fetchImpl: async () => response(429, {}, { "retry-after": "2" })
  });
  assert.equal(rateLimited.ok, false);
  assert.equal(rateLimited.reason, "discord_rate_limited");
  assert.equal(rateLimited.retryAfter, "2");

  const malformed = await collectDiscordGuildMembers({
    guildId, botToken,
    fetchImpl: async () => response(200, [{ user: { id: "bad", username: "x" }, roles: [] }])
  });
  assert.equal(malformed.ok, false);
  assert.equal(malformed.reason, "invalid_discord_response");
}

async function testRoleSelection() {
  const rows = buildCommunityStaffStageRows({
    discordMembers: [
      makeMember(idA, [roleMember, roleAdmin]),
      makeMember(idB, [roleMember])
    ],
    eligibleMemberIds: new Set([idA, idB]),
    configuredRoles: [
      { roleId: roleMember, displayName: "Member", rank: 100, status: "active" },
      { roleId: roleAdmin, displayName: "Admin", rank: 300, status: "active" }
    ],
    leaseToken: "A".repeat(48),
    nowSeconds: 2000000000
  });
  assert.equal(rows.length, 2);
  assert.equal(rows.find(row => row.discordId === idA).roleTitle, "Admin");
  assert.equal(rows.find(row => row.discordId === idA).rank, 300);
  assert.equal(rows.find(row => row.discordId === idA).isStaff, 1);
  assert.equal(rows.find(row => row.discordId === idB).isStaff, 1);
  assert.equal(rows.find(row => row.discordId === idB).rank, 100);
}

async function testCompleteSnapshotAndFailureSafety() {
  const { raw, db } = createDatabase();
  const now = new Date().toISOString();
  try {
    raw.prepare(
      "INSERT INTO organizations(organization_id,slug,display_name,created_at,updated_at) VALUES(?,?,?,?,?)"
    ).run("org-sync", "org-sync", "Sync Test", now, now);
    for (const userId of [idA, idB, idC, actorId]) {
      raw.prepare(
        "INSERT INTO organization_memberships(organization_id,discord_user_id,created_at,updated_at) VALUES(?,?,?,?)"
      ).run("org-sync", userId, now, now);
    }
    raw.prepare(
      "INSERT INTO communities(community_id,organization_id,discord_guild_id,display_name,created_at,updated_at) VALUES(?,?,?,?,?,?)"
    ).run("community-a", "org-sync", guildId, "Community A", now, now);
    for (const userId of [idA, idB, idC]) {
      raw.prepare(
        "INSERT INTO community_memberships(community_id,organization_id,discord_user_id,created_at,updated_at) VALUES(?,?,?,?,?)"
      ).run("community-a", "org-sync", userId, now, now);
    }
    raw.prepare(
      "INSERT INTO community_roles(community_id,discord_role_id,display_name,rank,created_at,updated_at) VALUES(?,?,?,?,?,?)"
    ).run("community-a", roleAdmin, "Admin", 300, now, now);
    raw.prepare(
      "INSERT INTO community_roles(community_id,discord_role_id,display_name,rank,created_at,updated_at) VALUES(?,?,?,?,?,?)"
    ).run("community-a", roleMember, "Member", 100, now, now);
    raw.prepare(`
      INSERT INTO community_staff(
        community_id,discord_id,username,role_title,rank,first_seen_at,last_seen_at,status
      ) VALUES(?,?,?,?,?,?,?,'active')
    `).run("community-a", idC, "departed", "Admin", 300, now, now);

    const guildMembers = [
      makeMember(idA, [roleAdmin], "alice"),
      makeMember(idB, [guildId], "bob")
    ];
    const result = await syncCommunityStaff({
      db, communityId: "community-a", organizationId: "org-sync",
      actorId, botToken, now: Date.parse(now),
      fetchImpl: async () => response(200, guildMembers)
    });
    assert.equal(result.ok, true);
    assert.equal(result.scannedMembers, 2);
    assert.equal(result.eligibleMembers, 2);
    assert.equal(result.activeStaff, 1);

    const staffA = raw.prepare(
      "SELECT username,status,can_manage,role_title FROM community_staff WHERE community_id=? AND discord_id=?"
    ).get("community-a", idA);
    assert.equal(staffA.username, "alice");
    assert.equal(staffA.status, "active");
    assert.equal(staffA.can_manage, 0);
    assert.equal(staffA.role_title, "Admin");
    const staffB = raw.prepare(
      "SELECT status FROM community_staff WHERE community_id=? AND discord_id=?"
    ).get("community-a", idB);
    assert.equal(staffB, undefined);
    const staffC = raw.prepare(
      "SELECT status FROM community_staff WHERE community_id=? AND discord_id=?"
    ).get("community-a", idC);
    assert.equal(staffC.status, "inactive");
    const membershipB = raw.prepare(
      "SELECT status,discord_role_ids_json FROM community_memberships WHERE community_id=? AND discord_user_id=?"
    ).get("community-a", idB);
    assert.equal(membershipB.status, "active");
    assert.deepEqual(JSON.parse(membershipB.discord_role_ids_json), [guildId]);
    const departed = raw.prepare(
      "SELECT status FROM community_memberships WHERE community_id=? AND discord_user_id=?"
    ).get("community-a", idC);
    assert.equal(departed.status, "active");
    assert.deepEqual(JSON.parse(raw.prepare(
      "SELECT discord_role_ids_json FROM community_memberships WHERE community_id=? AND discord_user_id=?"
    ).get("community-a", idC).discord_role_ids_json), []);
    const lock = raw.prepare(
      "SELECT last_status,lease_token FROM community_staff_sync_locks WHERE community_id=?"
    ).get("community-a");
    assert.equal(lock.last_status, "succeeded");
    assert.equal(lock.lease_token, null);
    assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM community_staff_sync_stage").get().n, 0);

    const rejoined = await syncCommunityStaff({
      db, communityId: "community-a", organizationId: "org-sync",
      actorId, botToken, now: Date.parse(now) + 1500,
      fetchImpl: async () => response(200, [
        makeMember(idA, [roleAdmin], "alice"),
        makeMember(idB, [guildId], "bob"),
        makeMember(idC, [roleAdmin], "carol")
      ])
    });
    assert.equal(rejoined.ok, true);
    assert.equal(rejoined.activeStaff, 2);
    assert.equal(raw.prepare(
      "SELECT status FROM community_staff WHERE community_id=? AND discord_id=?"
    ).get("community-a", idC).status, "active");

    const failed = await syncCommunityStaff({
      db, communityId: "community-a", organizationId: "org-sync",
      actorId, botToken, now: Date.parse(now) + 3000,
      fetchImpl: async () => response(403, {})
    });
    assert.equal(failed.ok, false);
    assert.equal(failed.reason, "discord_access_denied");
    assert.equal(raw.prepare(
      "SELECT status FROM community_staff WHERE community_id=? AND discord_id=?"
    ).get("community-a", idA).status, "active");
    assert.equal(raw.prepare(
      "SELECT status FROM community_staff WHERE community_id=? AND discord_id=?"
    ).get("community-a", idC).status, "inactive");
    assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM community_staff_sync_stage").get().n, 0);
    assert.equal(raw.prepare(
      "SELECT last_status FROM community_staff_sync_locks WHERE community_id=?"
    ).get("community-a").last_status, "failed");
  } finally {
    raw.close();
  }
}

await testDiscordPaginationAndFailures();
await testRoleSelection();
await testCompleteSnapshotAndFailureSafety();
console.log("PASS：Discord 成員分頁、速率限制及不完整回應防護");
console.log("PASS：工作人員角色按社群設定及 rank 顯示資料選取");
console.log("PASS：完整快照才會更新名冊，離群成員會停用");
console.log("PASS：同步失敗不會覆寫現有名冊");
console.log("PASS：租戶範圍、同步鎖及暫存資料清理");
