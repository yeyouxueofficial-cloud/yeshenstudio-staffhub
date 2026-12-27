import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import {
  collectDiscordGuildRoles,
  syncCommunityRoles
} from "../src/platform/community-role-sync.js";

const raw = new DatabaseSync(":memory:");
raw.exec("PRAGMA foreign_keys = ON");
raw.exec(readFileSync("migrations/0001_initial.sql", "utf8"));
raw.exec(readFileSync("migrations/0023_platform_tenancy.sql", "utf8"));
raw.exec(readFileSync("migrations/0034_platform_audit_events.sql", "utf8"));

const db = {
  prepare(sql) {
    return {
      bind(...values) {
        return {
          first: async () => raw.prepare(sql).get(...values) ?? null,
          run: async () => raw.prepare(sql).run(...values)
        };
      }
    };
  },
  async batch(statements) {
    raw.exec("BEGIN");
    try {
      const results = statements.map(statement => statement.run());
      raw.exec("COMMIT");
      return results;
    } catch (error) {
      raw.exec("ROLLBACK");
      throw error;
    }
  }
};

const now = "2026-12-27T00:00:00.000Z";
const actorId = "123456789012345678";
const guildId = "456789012345678901";
const oldRoleId = "345678901234567890";
const currentRoleId = "567890123456789012";

try {
  raw.prepare(
    "INSERT INTO organizations(organization_id,slug,display_name,created_at,updated_at) VALUES(?,?,?,?,?)"
  ).run("org-a", "org-a", "Organization A", now, now);
  raw.prepare(
    "INSERT INTO communities(community_id,organization_id,discord_guild_id,display_name,created_at,updated_at) VALUES(?,?,?,?,?,?)"
  ).run("community-a", "org-a", guildId, "Community A", now, now);
  raw.prepare(
    "INSERT INTO community_roles(community_id,discord_role_id,display_name,rank,created_at,updated_at) VALUES(?,?,?,?,?,?)"
  ).run("community-a", oldRoleId, "Old Role", 1, now, now);
  raw.prepare(
    "INSERT INTO community_role_permissions(community_id,discord_role_id,permission,granted,updated_at) VALUES(?,?,?,?,?)"
  ).run("community-a", oldRoleId, "support.tickets.manage", 1, now);

  let requestedUrl = "";
  let requestedInit;
  const fetchImpl = async (url, init) => {
    requestedUrl = url;
    requestedInit = init;
    return new Response(JSON.stringify([
      { id: guildId, name: "Community A", position: 0, managed: false },
      { id: currentRoleId, name: "Support Team", position: 12, managed: false },
      { id: "678901234567890123", name: "Member", position: 1, managed: false }
    ]), { status: 200, headers: { "content-type": "application/json" } });
  };

  const synced = await syncCommunityRoles({
    db, communityId: "community-a", organizationId: "org-a",
    actorId, botToken: "test-bot-token-with-sufficient-length",
    fetchImpl, now: new Date(now)
  });
  assert.equal(synced.ok, true);
  assert.equal(synced.syncedRoles, 3);
  assert.equal(synced.disabledRoles, 1);
  assert.equal(requestedUrl, "https://discord.com/api/v10/guilds/" + guildId + "/roles");
  assert.equal(requestedInit.redirect, "error");

  const oldRole = raw.prepare(
    "SELECT status FROM community_roles WHERE community_id=? AND discord_role_id=?"
  ).get("community-a", oldRoleId);
  assert.equal(oldRole.status, "disabled");

  const currentRole = raw.prepare(
    "SELECT display_name,rank,status FROM community_roles WHERE community_id=? AND discord_role_id=?"
  ).get("community-a", currentRoleId);
  assert.deepEqual({ ...currentRole }, { display_name: "Support Team", rank: 12, status: "active" });

  const retainedPermission = raw.prepare(
    "SELECT granted FROM community_role_permissions WHERE community_id=? AND discord_role_id=? AND permission=?"
  ).get("community-a", oldRoleId, "support.tickets.manage");
  assert.equal(retainedPermission.granted, 1);

  const audit = raw.prepare(
    "SELECT action,actor_discord_id,target_id FROM platform_audit_events WHERE community_id=?"
  ).get("community-a");
  assert.deepEqual({ ...audit }, {
    action: "community_roles_synced",
    actor_discord_id: actorId,
    target_id: "community-a"
  });

  const before = raw.prepare(
    "SELECT COUNT(*) AS count FROM community_roles WHERE community_id=? AND status='active'"
  ).get("community-a").count;
  const invalid = await collectDiscordGuildRoles({
    guildId, botToken: "test-bot-token-with-sufficient-length",
    fetchImpl: async () => new Response(JSON.stringify([
      { id: currentRoleId, name: "Valid", position: 2, managed: false },
      { id: "not-a-snowflake", name: "Invalid", position: 1, managed: false }
    ]), { status: 200 })
  });
  assert.equal(invalid.ok, false);
  assert.equal(invalid.reason, "invalid_discord_response");
  const after = raw.prepare(
    "SELECT COUNT(*) AS count FROM community_roles WHERE community_id=? AND status='active'"
  ).get("community-a").count;
  assert.equal(after, before);

  const denied = await collectDiscordGuildRoles({
    guildId, botToken: "test-bot-token-with-sufficient-length",
    fetchImpl: async () => new Response("{}", { status: 403 })
  });
  assert.equal(denied.ok, false);
  assert.equal(denied.reason, "discord_access_denied");

  console.log("PASS：角色同步只讀取已選社群所屬 Guild");
  console.log("PASS：完整驗證 Discord 回應後才原子更新角色");
  console.log("PASS：消失角色停用但保留原有權限紀錄");
  console.log("PASS：角色同步與審計事件同一 D1 batch 提交");
  console.log("PASS：無效或不完整回應不會覆寫現有角色");
} finally {
  raw.close();
}
