import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { handlePlatformTenantRoutes } from "../src/platform/tenant-routes.js";

const raw = new DatabaseSync(":memory:");
raw.exec("PRAGMA foreign_keys = ON");
raw.exec(readFileSync("migrations/0001_initial.sql", "utf8"));
raw.exec(readFileSync("migrations/0023_platform_tenancy.sql", "utf8"));
raw.exec(readFileSync("migrations/0024_community_staff_identity.sql", "utf8"));
raw.exec(readFileSync("migrations/0033_module_entitlements.sql", "utf8"));
raw.exec(readFileSync("migrations/0034_platform_audit_events.sql", "utf8"));

const db = {
  prepare(sql) {
    return {
      bind(...values) {
        return {
          first: async () => raw.prepare(sql).get(...values) ?? null,
          all: async () => ({ results: raw.prepare(sql).all(...values) }),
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

try {
  const now = "2026-12-01T00:00:00+00:00";
  const nowSeconds = Math.floor(Date.now() / 1000);
  const actorId = "123456789012345678";
  const grantor = "234567890123456789";
  const roleId = "345678901234567890";
  const session = { actorId, sessionId: "session:route-test" };

  raw.prepare(
    "INSERT INTO organizations(organization_id,slug,display_name,created_at,updated_at) VALUES(?,?,?,?,?)"
  ).run("org-a", "org-a", "Organization A", now, now);
  raw.prepare(
    "INSERT INTO organization_memberships(organization_id,discord_user_id,created_at,updated_at) VALUES(?,?,?,?)"
  ).run("org-a", actorId, now, now);
  raw.prepare(
    "INSERT INTO communities(community_id,organization_id,discord_guild_id,display_name,created_at,updated_at) VALUES(?,?,?,?,?,?)"
  ).run("community-a", "org-a", "456789012345678901", "Community A", now, now);
  raw.prepare(
    "INSERT INTO community_memberships(community_id,organization_id,discord_user_id,discord_role_ids_json,roles_verified_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?)"
  ).run("community-a", "org-a", actorId, JSON.stringify([roleId]), nowSeconds, now, now);
  raw.prepare(
    "INSERT INTO community_roles(community_id,discord_role_id,display_name,created_at,updated_at) VALUES(?,?,?,?,?)"
  ).run("community-a", roleId, "Admin", now, now);
  raw.prepare(
    "INSERT INTO community_role_permissions(community_id,discord_role_id,permission,granted,updated_at) VALUES(?,?,?,?,?)"
  ).run("community-a", roleId, "staff.view", 1, now);

  const listResponse = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/tenants"),
    { DB: db }, session, true
  );
  assert.equal(listResponse.status, 200);
  const listBody = await listResponse.json();
  assert.equal(listBody.tenants.length, 1);
  assert.equal(listBody.tenants[0].communityId, "community-a");

  const selectResponse = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/tenant/select", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ communityId: "community-a", organizationId: "org-b" })
    }),
    { DB: db }, session, true
  );
  assert.equal(selectResponse.status, 200);
  const selectBody = await selectResponse.json();
  assert.equal(selectBody.tenant.organizationId, "org-a");
  assert.equal(selectBody.tenant.communityId, "community-a");
  assert.deepEqual(selectBody.permissions, ["staff.view"]);
  assert.match(selectResponse.headers.get("set-cookie"), /ng_community=community-a/);
  assert.match(selectResponse.headers.get("set-cookie"), /HttpOnly/);
  assert.match(selectResponse.headers.get("set-cookie"), /Secure/);

  const contextResponse = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/tenant/context", {
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(contextResponse.status, 200);
  const contextBody = await contextResponse.json();
  assert.equal(contextBody.tenant.organizationId, "org-a");
  assert.equal(contextBody.isOrganizationOwner, false);

  for (const cookieHeader of [
    "ng_community=community-a; ng_community=community-a",
    "ng_community=community-a; ng_community=community-b",
    "ng_community=%E0%A4%A"
  ]) {
    const ambiguousContext = await handlePlatformTenantRoutes(
      new Request("https://staffhub.example/api/platform/tenant/context", {
        headers: { Cookie: cookieHeader }
      }),
      { DB: db }, session, true
    );
    assert.equal(ambiguousContext.status, 409,
      "duplicate or malformed community selectors must never resolve to a tenant");
  }

  const syncDenied = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/staff/sync", {
      method: "POST",
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db, DISCORD_BOT_TOKEN: "test-token-that-is-long-enough" }, session, true
  );
  assert.equal(syncDenied.status, 403);

  const rolesDenied = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/roles", {
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(rolesDenied.status, 403);

  raw.prepare(
    "UPDATE organization_memberships SET membership_role='owner' WHERE organization_id=? AND discord_user_id=?"
  ).run("org-a", actorId);
  const ownerContextResponse = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/tenant/context", {
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(ownerContextResponse.status, 200);
  assert.equal((await ownerContextResponse.json()).isOrganizationOwner, true);

  // Suspending a Guild is organization-owner-only and affects only that
  // community. The actor keeps access through the sibling community.
  const secondaryCommunityId = "community-secondary";
  const secondaryGuildId = "867890123456789012";
  raw.prepare(
    "INSERT INTO communities(community_id,organization_id,discord_guild_id,display_name,created_at,updated_at) VALUES(?,?,?,?,?,?)"
  ).run(secondaryCommunityId, "org-a", secondaryGuildId, "Secondary Community", now, now);
  raw.prepare(
    "INSERT INTO community_memberships(community_id,organization_id,discord_user_id,status,permission_version,created_at,updated_at) VALUES(?,?,?,'active',7,?,?)"
  ).run(secondaryCommunityId, "org-a", actorId, now, now);
  raw.prepare(
    "INSERT INTO module_entitlements(community_id,module_key,status,configuration_json,updated_at) VALUES(?,'support','enabled','{}',?)"
  ).run(secondaryCommunityId, now);

  const suspendSecondary = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/organization/communities/suspend", {
      method: "POST",
      headers: { Cookie: "ng_community=community-a", "content-type": "application/json" },
      body: JSON.stringify({ communityId: secondaryCommunityId })
    }),
    { DB: db }, session, true
  );
  assert.equal(suspendSecondary.status, 200);
  const suspendSecondaryBody = await suspendSecondary.json();
  assert.equal(suspendSecondaryBody.status, "suspended");
  assert.equal(suspendSecondaryBody.requiresOwnerReverificationToRestore, true);
  assert.equal(raw.prepare("SELECT status FROM communities WHERE community_id=?")
    .get(secondaryCommunityId).status, "suspended");
  const secondaryMembership = raw.prepare(
    "SELECT status,permission_version FROM community_memberships WHERE community_id=? AND discord_user_id=?"
  ).get(secondaryCommunityId, actorId);
  assert.equal(secondaryMembership.status, "suspended");
  assert.equal(secondaryMembership.permission_version, 8);
  assert.equal(raw.prepare(
    "SELECT status FROM module_entitlements WHERE community_id=? AND module_key='support'"
  ).get(secondaryCommunityId).status, "suspended");
  const suspendAudit = raw.prepare(
    "SELECT action,actor_discord_id,target_id FROM platform_audit_events WHERE community_id=? ORDER BY id DESC LIMIT 1"
  ).get(secondaryCommunityId);
  assert.equal(suspendAudit.action, "community_suspended");
  assert.equal(suspendAudit.actor_discord_id, actorId);
  assert.equal(suspendAudit.target_id, secondaryCommunityId);

  const repeatSuspend = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/organization/communities/suspend", {
      method: "POST",
      headers: { Cookie: "ng_community=community-a", "content-type": "application/json" },
      body: JSON.stringify({ communityId: secondaryCommunityId })
    }),
    { DB: db }, session, true
  );
  assert.equal(repeatSuspend.status, 409);

  const lastGuildSuspend = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/organization/communities/suspend", {
      method: "POST",
      headers: { Cookie: "ng_community=community-a", "content-type": "application/json" },
      body: JSON.stringify({ communityId: "community-a" })
    }),
    { DB: db }, session, true
  );
  assert.equal(lastGuildSuspend.status, 409);
  assert.match((await lastGuildSuspend.json()).error, /最後一個啟用中/);

  raw.prepare(
    "UPDATE organization_memberships SET membership_role='admin' WHERE organization_id=? AND discord_user_id=?"
  ).run("org-a", actorId);
  const suspendDenied = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/organization/communities/suspend", {
      method: "POST",
      headers: { Cookie: "ng_community=community-a", "content-type": "application/json" },
      body: JSON.stringify({ communityId: "community-a" })
    }),
    { DB: db }, session, true
  );
  assert.equal(suspendDenied.status, 403);
  raw.prepare(
    "UPDATE organization_memberships SET membership_role='owner' WHERE organization_id=? AND discord_user_id=?"
  ).run("org-a", actorId);

  const memberId = "987654321098765432";
  const invalidMemberGrant = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/members", {
      method: "POST",
      headers: { Cookie: "ng_community=community-a", "content-type": "application/json" },
      body: JSON.stringify({ discordUserId: "not-a-discord-id" })
    }),
    { DB: db, DISCORD_BOT_TOKEN: "test-token-that-is-long-enough" }, session, true
  );
  assert.equal(invalidMemberGrant.status, 400);

  const previousFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.equal(
      url,
      "https://discord.com/api/v10/guilds/456789012345678901/members/" + memberId
    );
    assert.equal(options.headers.Authorization, "Bot test-token-that-is-long-enough");
    return Response.json({ user: { id: memberId }, roles: [roleId] });
  };
  const grantMember = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/members", {
      method: "POST",
      headers: { Cookie: "ng_community=community-a", "content-type": "application/json" },
      body: JSON.stringify({ discordUserId: memberId })
    }),
    { DB: db, DISCORD_BOT_TOKEN: "test-token-that-is-long-enough" }, session, true
  );
  assert.equal(grantMember.status, 200);
  const grantBody = await grantMember.json();
  assert.equal(grantBody.ok, true);
  assert.equal(grantBody.member.discordUserId, memberId);
  assert.equal(grantBody.member.roleCount, 1);

  const memberOrg = raw.prepare(
    "SELECT membership_role,status FROM organization_memberships WHERE organization_id=? AND discord_user_id=?"
  ).get("org-a", memberId);
  assert.deepEqual({ ...memberOrg }, { membership_role: "member", status: "active" });
  const memberCommunity = raw.prepare(
    "SELECT status,discord_role_ids_json,roles_verified_at FROM community_memberships WHERE community_id=? AND discord_user_id=?"
  ).get("community-a", memberId);
  assert.equal(memberCommunity.status, "active");
  assert.deepEqual(JSON.parse(memberCommunity.discord_role_ids_json), [roleId]);
  assert.ok(memberCommunity.roles_verified_at > 0);

  const memberPageOne = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/members?limit=1", {
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(memberPageOne.status, 200);
  const pageOneBody = await memberPageOne.json();
  assert.equal(pageOneBody.members.length, 1);
  assert.equal(pageOneBody.members[0].discordUserId, memberId);
  assert.equal(pageOneBody.nextCursor, memberId);

  const memberPageTwo = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/members?limit=1&beforeId=" + memberId, {
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(memberPageTwo.status, 200);
  const pageTwoBody = await memberPageTwo.json();
  assert.equal(pageTwoBody.members.length, 1);
  assert.equal(pageTwoBody.members[0].discordUserId, actorId);

  const suspendOwner = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/members/" + actorId + "/suspend", {
      method: "POST",
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(suspendOwner.status, 409);

  const suspendMember = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/members/" + memberId + "/suspend", {
      method: "POST",
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(suspendMember.status, 200);
  const suspendedRow = raw.prepare(
    "SELECT status,permission_version FROM community_memberships WHERE community_id=? AND discord_user_id=?"
  ).get("community-a", memberId);
  assert.equal(suspendedRow.status, "suspended");
  assert.equal(suspendedRow.permission_version, 2);

  const reactivateMember = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/members", {
      method: "POST",
      headers: { Cookie: "ng_community=community-a", "content-type": "application/json" },
      body: JSON.stringify({ discordUserId: memberId })
    }),
    { DB: db, DISCORD_BOT_TOKEN: "test-token-that-is-long-enough" }, session, true
  );
  assert.equal(reactivateMember.status, 200);
  const reactivatedRow = raw.prepare(
    "SELECT status,permission_version FROM community_memberships WHERE community_id=? AND discord_user_id=?"
  ).get("community-a", memberId);
  assert.equal(reactivatedRow.status, "active");
  assert.equal(reactivatedRow.permission_version, 3);
  globalThis.fetch = previousFetch;

  // Re-granting access to one community must never reactivate a previously
  // suspended organization membership and thereby unlock other communities.
  raw.prepare(
    "UPDATE organization_memberships SET status='suspended' WHERE organization_id=? AND discord_user_id=?"
  ).run("org-a", memberId);
  globalThis.fetch = async () => Response.json({ user: { id: memberId }, roles: [roleId] });
  const suspendedOrganizationGrant = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/members", {
      method: "POST",
      headers: { Cookie: "ng_community=community-a", "content-type": "application/json" },
      body: JSON.stringify({ discordUserId: memberId })
    }),
    { DB: db, DISCORD_BOT_TOKEN: "test-token-that-is-long-enough" }, session, true
  );
  globalThis.fetch = previousFetch;
  assert.equal(suspendedOrganizationGrant.status, 409);
  assert.equal(
    raw.prepare("SELECT status FROM organization_memberships WHERE organization_id=? AND discord_user_id=?")
      .get("org-a", memberId).status,
    "suspended"
  );

  const addOrganizationMember = raw.prepare(
    "INSERT INTO organization_memberships(organization_id,discord_user_id,created_at,updated_at) VALUES(?,?,?,?)"
  );
  for (let index = 1; index <= 51; index += 1) {
    addOrganizationMember.run("org-a", String(700000000000000000n + BigInt(index)), now, now);
  }
  const organizationMembers = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/organization/members?limit=50", {
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(organizationMembers.status, 200);
  raw.prepare(
    "INSERT INTO organizations(organization_id,slug,display_name,created_at,updated_at) VALUES(?,?,?,?,?)"
  ).run("org-b", "org-b", "Organization B", now, now);
  const otherOrganizationMemberId = "876543210987654321";
  raw.prepare(
    "INSERT INTO organization_memberships(organization_id,discord_user_id,created_at,updated_at) VALUES(?,?,?,?)"
  ).run("org-b", otherOrganizationMemberId, now, now);
  const organizationMembersBody = await organizationMembers.json();
  assert.equal(organizationMembersBody.members.length, 50);
  assert.ok(organizationMembersBody.nextCursor);
  const organizationMembersSecondPage = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/organization/members?limit=50&after=" +
      encodeURIComponent(organizationMembersBody.nextCursor), {
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(organizationMembersSecondPage.status, 200);
  const organizationMembersSecondPageBody = await organizationMembersSecondPage.json();
  assert.equal(organizationMembersSecondPageBody.members.length, 3);
  assert.equal(organizationMembersSecondPageBody.nextCursor, null);
  const allOrganizationMemberIds = [
    ...organizationMembersBody.members, ...organizationMembersSecondPageBody.members
  ].map(item => item.discordUserId);
  assert.equal(new Set(allOrganizationMemberIds).size, 53);
  const invalidOrganizationCursor = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/organization/members?after=member%3Anot-a-snowflake", {
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(invalidOrganizationCursor.status, 400);
  const invalidOrganizationLimit = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/organization/members?limit=101", {
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(invalidOrganizationLimit.status, 400);
  const suspendedOrganizationMember = [...organizationMembersBody.members, ...organizationMembersSecondPageBody.members]
    .find(item => item.discordUserId === memberId);
  assert.equal(suspendedOrganizationMember.status, "suspended");
  assert.equal(suspendedOrganizationMember.organizationRole, "member");
  assert.equal(suspendedOrganizationMember.activeCommunityCount, 0);
  assert.ok(!organizationMembersBody.members.some(item => item.discordUserId === otherOrganizationMemberId),
    "organization member list must not disclose another organization's members");

  const restoreOrganizationMember = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/organization/members/" + memberId + "/restore", {
      method: "POST",
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  const restoreOrganizationMemberBody = await restoreOrganizationMember.json();
  assert.equal(restoreOrganizationMember.status, 200, JSON.stringify(restoreOrganizationMemberBody));
  assert.equal(restoreOrganizationMemberBody.communityAccess, "suspended_requires_reverification");
  assert.equal(
    raw.prepare("SELECT status FROM organization_memberships WHERE organization_id=? AND discord_user_id=?")
      .get("org-a", memberId).status,
    "active"
  );
  const communityAfterOrganizationRestore = raw.prepare(
    "SELECT status,permission_version FROM community_memberships WHERE community_id=? AND discord_user_id=?"
  ).get("community-a", memberId);
  assert.equal(communityAfterOrganizationRestore.status, "suspended");
  assert.equal(communityAfterOrganizationRestore.permission_version, 4);
  const organizationRestoreAudit = raw.prepare(
    "SELECT community_id,action FROM platform_audit_events WHERE organization_id=? AND target_id=? ORDER BY id DESC LIMIT 1"
  ).get("org-a", memberId);
  assert.equal(organizationRestoreAudit.community_id, null);
  assert.equal(organizationRestoreAudit.action, "organization_member_access_restored");

  raw.prepare(
    "UPDATE organization_memberships SET status='active' WHERE organization_id=? AND discord_user_id=?"
  ).run("org-a", memberId);

  const rolesResponse = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/roles", {
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(rolesResponse.status, 200);
  const rolesBody = await rolesResponse.json();
  assert.equal(rolesBody.tenant.communityId, "community-a");
  assert.equal(rolesBody.roles.length, 1);
  assert.equal(rolesBody.roles[0].roleId, roleId);
  assert.deepEqual(rolesBody.roles[0].permissions, ["staff.view"]);

  raw.prepare(
    "UPDATE organization_memberships SET membership_role='admin' WHERE organization_id=? AND discord_user_id=?"
  ).run("org-a", actorId);

  const organizationRecoveryDenied = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/organization/members/" + memberId + "/restore", {
      method: "POST",
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(organizationRecoveryDenied.status, 403);

  const modulesDenied = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/modules", {
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(modulesDenied.status, 403);

  const moduleWriteDenied = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/modules/support", {
      method: "PUT",
      headers: { Cookie: "ng_community=community-a", "content-type": "application/json" },
      body: JSON.stringify({
        status: "enabled",
        configuration: { categoryId: "767890123456789012" }
      })
    }),
    { DB: db }, session, true
  );
  assert.equal(moduleWriteDenied.status, 403);

  raw.prepare(
    "UPDATE organization_memberships SET membership_role='owner' WHERE organization_id=? AND discord_user_id=?"
  ).run("org-a", actorId);

  raw.prepare(
    "INSERT INTO community_role_permissions(community_id,discord_role_id,permission,granted,updated_at) VALUES(?,?,?,?,?)"
  ).run("community-a", roleId, "modules.manage", 1, now);

  const modulesBefore = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/modules", {
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(modulesBefore.status, 200);
  assert.equal((await modulesBefore.json()).modules[0].status, "disabled");

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify([
    { id: "767890123456789012", guild_id: "456789012345678901", type: 0 }
  ]), { status: 200 });
  const nonCategoryChannel = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/modules/support", {
      method: "PUT",
      headers: { Cookie: "ng_community=community-a", "content-type": "application/json" },
      body: JSON.stringify({
        status: "enabled",
        configuration: { categoryId: "767890123456789012" },
        startsAt: null,
        expiresAt: null
      })
    }),
    { DB: db, DISCORD_BOT_TOKEN: "test-token-that-is-long-enough" }, session, true
  );
  assert.equal(nonCategoryChannel.status, 400);

  globalThis.fetch = async () => new Response(JSON.stringify([
    { id: "767890123456789012", guild_id: "456789012345678901", type: 4 }
  ]), { status: 200 });

  const moduleEnabled = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/modules/support", {
      method: "PUT",
      headers: { Cookie: "ng_community=community-a", "content-type": "application/json" },
      body: JSON.stringify({
        status: "enabled",
        configuration: { categoryId: "767890123456789012" },
        startsAt: null,
        expiresAt: null
      })
    }),
    { DB: db, DISCORD_BOT_TOKEN: "test-token-that-is-long-enough" }, session, true
  );
  globalThis.fetch = originalFetch;
  assert.equal(moduleEnabled.status, 200);
  const enabledBody = await moduleEnabled.json();
  assert.equal(enabledBody.module.key, "support");
  assert.equal(enabledBody.module.status, "enabled");
  assert.equal(enabledBody.module.configuration.categoryId, "767890123456789012");

  const lifecycleCases = [
    {
      name: "enabled entitlement",
      status: "enabled",
      startsAt: null,
      expiresAt: null,
      expected: "enabled"
    },
    {
      name: "not-yet-started entitlement",
      status: "enabled",
      startsAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      expiresAt: null,
      expected: "scheduled"
    },
    {
      name: "elapsed entitlement",
      status: "enabled",
      startsAt: null,
      expiresAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      expected: "expired"
    },
    {
      name: "suspended entitlement",
      status: "suspended",
      startsAt: null,
      expiresAt: null,
      expected: "suspended"
    },
    {
      name: "malformed lifecycle date",
      status: "enabled",
      startsAt: "not-a-date",
      expiresAt: null,
      expected: "invalid"
    }
  ];

  for (const item of lifecycleCases) {
    raw.prepare(
      "UPDATE module_entitlements SET status=?, starts_at=?, expires_at=? " +
      "WHERE community_id=? AND module_key='support'"
    ).run(item.status, item.startsAt, item.expiresAt, "community-a");
    const statusResponse = await handlePlatformTenantRoutes(
      new Request("https://staffhub.example/api/platform/community/modules", {
        headers: { Cookie: "ng_community=community-a" }
      }),
      { DB: db }, session, true
    );
    assert.equal(statusResponse.status, 200, item.name);
    const module = (await statusResponse.json()).modules[0];
    assert.equal(module.status, item.status, item.name + " must preserve configured status");
    assert.equal(module.effectiveStatus, item.expected, item.name + " effective status");
  }

  raw.prepare(
    "UPDATE module_entitlements SET status='enabled', starts_at=NULL, expires_at=NULL " +
    "WHERE community_id=? AND module_key='support'"
  ).run("community-a");

  const storedEntitlement = raw.prepare(
    "SELECT status, configuration_json, updated_by_discord_id FROM module_entitlements WHERE community_id=? AND module_key='support'"
  ).get("community-a");
  assert.equal(storedEntitlement.status, "enabled");
  assert.equal(JSON.parse(storedEntitlement.configuration_json).categoryId, "767890123456789012");
  assert.equal(storedEntitlement.updated_by_discord_id, actorId);

  const moduleAudit = raw.prepare(
    "SELECT action, target_type, target_id, actor_discord_id FROM platform_audit_events WHERE community_id=? AND action='community_module_entitlement_updated'"
  ).get("community-a");
  const auditResponse = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/audit?limit=10", {
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(auditResponse.status, 200);
  const auditBody = await auditResponse.json();
  assert.ok(auditBody.events.some(event => event.action === "community_module_entitlement_updated"));

  raw.prepare(
    "INSERT INTO communities(community_id,organization_id,discord_guild_id,display_name,created_at,updated_at) VALUES(?,?,?,?,?,?)"
  ).run("community-b", "org-a", "767890123456789012", "Community B", now, now);
  const foreignCommunityMembers = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/members", {
      headers: { Cookie: "ng_community=community-b" }
    }),
    { DB: db }, session, true
  );
  assert.equal(foreignCommunityMembers.status, 403,
    "a member of Community A must not list Community B memberships");

  raw.prepare(
    "INSERT INTO platform_audit_events(organization_id,community_id,actor_discord_id,action,target_type,target_id,details_json,created_at) VALUES(?,?,?,?,?,?,?,?)"
  ).run("org-a", "community-a", actorId, "pagination_old", "test", "old", "{}", now);
  raw.prepare(
    "INSERT INTO platform_audit_events(organization_id,community_id,actor_discord_id,action,target_type,target_id,details_json,created_at) VALUES(?,?,?,?,?,?,?,?)"
  ).run("org-a", "community-a", actorId, "pagination_new", "test", "new", "{}", now);
  raw.prepare(
    "INSERT INTO platform_audit_events(organization_id,community_id,actor_discord_id,action,target_type,target_id,details_json,created_at) VALUES(?,?,?,?,?,?,?,?)"
  ).run("org-a", "community-b", actorId, "other_community_secret", "test", "foreign", "{}", now);

  const auditPageOne = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/audit?limit=1", {
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(auditPageOne.status, 200);
  const auditPageOneBody = await auditPageOne.json();
  assert.equal(auditPageOneBody.events.length, 1);
  assert.equal(auditPageOneBody.events[0].action, "pagination_new");
  assert.ok(auditPageOneBody.nextCursor);

  const auditPageTwo = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/audit?limit=1&beforeId=" + auditPageOneBody.nextCursor, {
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(auditPageTwo.status, 200);
  const auditPageTwoBody = await auditPageTwo.json();
  assert.equal(auditPageTwoBody.events.length, 1);
  assert.equal(auditPageTwoBody.events[0].action, "pagination_old");
  assert.ok(!auditPageTwoBody.events.some(event => event.action === "other_community_secret"));

  const auditIncludingOrganizationEvents = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/audit?limit=100", {
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(auditIncludingOrganizationEvents.status, 200);
  const organizationAuditEvents = (await auditIncludingOrganizationEvents.json()).events;
  assert.ok(organizationAuditEvents.some(event => event.action === "organization_member_access_restored"));
  assert.ok(!organizationAuditEvents.some(event => event.action === "other_community_secret"));

  const invalidAuditCursor = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/audit?beforeId=not-a-number", {
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(invalidAuditCursor.status, 400);

  assert.deepEqual({ ...moduleAudit }, {
    action: "community_module_entitlement_updated",
    target_type: "module",
    target_id: "support",
    actor_discord_id: actorId
  });

  const invalidModuleConfig = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/modules/support", {
      method: "PUT",
      headers: { Cookie: "ng_community=community-a", "content-type": "application/json" },
      body: JSON.stringify({
        status: "enabled",
        configuration: { categoryId: "not-a-discord-id" }
      })
    }),
    { DB: db }, session, true
  );
  assert.equal(invalidModuleConfig.status, 400);

  raw.prepare(
    "UPDATE organization_memberships SET membership_role='admin' WHERE organization_id=? AND discord_user_id=?"
  ).run("org-a", actorId);

  const membersReadNonOwner = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/members", {
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(membersReadNonOwner.status, 403);

  const memberSuspendNonOwner = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/members/" + memberId + "/suspend", {
      method: "POST",
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(memberSuspendNonOwner.status, 403);

  const roleSyncNonOwner = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/roles/sync", {
      method: "POST",
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db, DISCORD_BOT_TOKEN: "test-token-that-is-long-enough" }, session, true
  );
  assert.equal(roleSyncNonOwner.status, 403);

  const rolePermissionsNonOwner = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/roles/" + roleId + "/permissions", {
      method: "PUT",
      headers: { Cookie: "ng_community=community-a", "content-type": "application/json" },
      body: JSON.stringify({ grants: {
        "modules.view": true,
        "modules.manage": true,
        "permissions.view": true,
        "staff.view": true,
        "staff.sync": false,
        "support.tickets.manage": true
      }})
    }),
    { DB: db }, session, true
  );
  assert.equal(rolePermissionsNonOwner.status, 403);

  raw.prepare(
    "UPDATE organization_memberships SET membership_role='owner' WHERE organization_id=? AND discord_user_id=?"
  ).run("org-a", actorId);

  const rolePermissionsSaved = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/roles/" + roleId + "/permissions", {
      method: "PUT",
      headers: { Cookie: "ng_community=community-a", "content-type": "application/json" },
      body: JSON.stringify({ grants: {
        "modules.view": true,
        "modules.manage": true,
        "permissions.view": true,
        "staff.view": true,
        "staff.sync": false,
        "support.tickets.manage": true
      }})
    }),
    { DB: db }, session, true
  );
  assert.equal(rolePermissionsSaved.status, 200);
  const savedPermissions = await raw.prepare(
    "SELECT permission,granted FROM community_role_permissions WHERE community_id=? AND discord_role_id=? ORDER BY permission"
  ).all("community-a", roleId);
  assert.equal(savedPermissions.length, 6);
  assert.equal(savedPermissions.find(row => row.permission === "support.tickets.manage").granted, 1);
  const roleAudit = raw.prepare(
    "SELECT action,target_type,target_id FROM platform_audit_events WHERE community_id=? AND action='community_role_permissions_updated'"
  ).get("community-a");
  assert.deepEqual({ ...roleAudit }, {
    action: "community_role_permissions_updated",
    target_type: "discord_role",
    target_id: roleId
  });

  const roleSyncMissingToken = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/roles/sync", {
      method: "POST",
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(roleSyncMissingToken.status, 503);

  const partialPermissionSet = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/community/roles/" + roleId + "/permissions", {
      method: "PUT",
      headers: { Cookie: "ng_community=community-a", "content-type": "application/json" },
      body: JSON.stringify({ grants: { "support.tickets.manage": true } })
    }),
    { DB: db }, session, true
  );
  assert.equal(partialPermissionSet.status, 400);

  const invalidSelect = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/tenant/select", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ communityId: "community-b" })
    }),
    { DB: db }, session, true
  );
  assert.equal(invalidSelect.status, 403);
  assert.equal(invalidSelect.headers.get("set-cookie"), null);

  // A suspended Guild can only be restored by an active organization owner
  // whose live Discord membership still proves MANAGE_GUILD. Only the actor's
  // membership returns; other members and module entitlements stay suspended.
  const previousDiscordFetch = globalThis.fetch;
  globalThis.fetch = async url => {
    const parsed = new URL(url);
    if (parsed.pathname === "/api/v10/guilds/" + secondaryGuildId) {
      return Response.json({ id: secondaryGuildId, owner_id: "998877665544332211" });
    }
    if (parsed.pathname === "/api/v10/guilds/" + secondaryGuildId + "/members/" + actorId) {
      return Response.json({ user: { id: actorId }, roles: [roleId] });
    }
    if (parsed.pathname === "/api/v10/guilds/" + secondaryGuildId + "/roles") {
      return Response.json([
        { id: secondaryGuildId, name: "@everyone", position: 0, permissions: "0" },
        { id: roleId, name: "Guild Manager", position: 5, permissions: "32", managed: false }
      ]);
    }
    throw new Error("Unexpected Discord API request: " + url);
  };
  const reactivateSecondary = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/organization/communities/reactivate", {
      method: "POST",
      headers: { Cookie: "ng_community=community-a", "content-type": "application/json" },
      body: JSON.stringify({ communityId: secondaryCommunityId })
    }),
    { DB: db, DISCORD_BOT_TOKEN: "test-token-that-is-long-enough" }, session, true
  );
  globalThis.fetch = previousDiscordFetch;
  const reactivateBody = await reactivateSecondary.json();
  assert.equal(reactivateSecondary.status, 200, JSON.stringify(reactivateBody));
  assert.equal(reactivateBody.status, "active");
  assert.equal(reactivateBody.actorMembership, "active");
  assert.equal(reactivateBody.otherMemberships, "suspended");
  assert.equal(reactivateBody.modules, "remain_suspended");
  assert.equal(raw.prepare("SELECT status FROM communities WHERE community_id=?")
    .get(secondaryCommunityId).status, "active");
  assert.equal(raw.prepare(
    "SELECT status,permission_version,discord_role_ids_json FROM community_memberships WHERE community_id=? AND discord_user_id=?"
  ).get(secondaryCommunityId, actorId).status, "active");
  assert.equal(raw.prepare(
    "SELECT status FROM module_entitlements WHERE community_id=? AND module_key='support'"
  ).get(secondaryCommunityId).status, "suspended");
  assert.equal(raw.prepare(
    "SELECT action FROM platform_audit_events WHERE community_id=? ORDER BY id DESC LIMIT 1"
  ).get(secondaryCommunityId).action, "community_reactivated");

  raw.prepare("UPDATE community_memberships SET roles_verified_at=? WHERE community_id=? AND discord_user_id=?")
    .run(nowSeconds - 901, "community-a", actorId);
  const staleContext = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/tenant/context", {
      headers: { Cookie: "ng_community=community-a" }
    }),
    { DB: db }, session, true
  );
  assert.equal(staleContext.status, 403);
  assert.match(staleContext.headers.get("set-cookie"), /Max-Age=0/);

  const clearResponse = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/tenant/clear", { method: "POST" }),
    { DB: db }, session, true
  );
  assert.equal(clearResponse.status, 200);
  assert.match(clearResponse.headers.get("set-cookie"), /Max-Age=0/);

  const unauthenticated = await handlePlatformTenantRoutes(
    new Request("https://staffhub.example/api/platform/tenants"),
    { DB: db }, null, true
  );
  assert.equal(unauthenticated.status, 401);

  console.log("PASS：租戶列表只顯示已核實會員關係");
  console.log("PASS：租戶選擇忽略客戶提供的 organizationId，從 D1 取得真實歸屬");
  console.log("PASS：HttpOnly 社群選擇 Cookie 不會取代每次請求的會員核實");
  console.log("PASS：權限核實過期會拒絕並清除選擇 Cookie");
  console.log("PASS：未登入及無權社群選擇均被拒絕");
} finally {
  raw.close();
}
