import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import worker from "../src/index.js";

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

const actorA = "123456789012345678";
const actorB = "234567890123456789";
const actorC = "345678901234567890";
const inviteToken = "invite_token_abcdefghijklmnopqrstuvwxyz_123456";
const communityInviteToken = "community_invite_token_abcdefghijklmnopqrstuvwxyz_789";
const now = Math.floor(Date.now() / 1000);
const timestamp = new Date(now * 1000).toISOString();

const { raw, db } = createDatabase();
const originalFetch = globalThis.fetch;
try {
  raw.prepare(
    "INSERT INTO organizations(organization_id,slug,display_name,created_at,updated_at) VALUES(?,?,?,?,?)"
  ).run("org-worker", "org-worker", "Worker Test Organization", timestamp, timestamp);
  raw.prepare(
    "INSERT INTO organization_memberships(organization_id,discord_user_id,created_at,updated_at) VALUES(?,?,?,?)"
  ).run("org-worker", actorA, timestamp, timestamp);
  raw.prepare(`
    INSERT INTO organization_invitations(
      invitation_id,organization_id,invitee_discord_id,membership_role,token_hash,
      invited_by_discord_id,expires_at,created_at
    ) VALUES(?,?,?,?,?,?,?,?)
  `).run(
    "org-invite-worker", "org-worker", actorB, "admin",
    await (async () => {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(inviteToken));
      return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
    })(),
    actorA, now + 3600, timestamp
  );

  const communityTokenHash = await (async () => {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(communityInviteToken));
    return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
  })();
  raw.prepare(
    "INSERT INTO communities(community_id,organization_id,discord_guild_id,display_name,created_at,updated_at) VALUES(?,?,?,?,?,?)"
  ).run("community-worker", "org-worker", "567890123456789012", "Worker Test Community", timestamp, timestamp);
  const env = {
    DB: db,
    PLATFORM_TENANCY_ENABLED: "true",
    DISCORD_CLIENT_ID: "discord-client-id",
    DISCORD_CLIENT_SECRET: "discord-client-secret",
    PLATFORM_INVITE_REDIRECT_URI: "https://staffhub.test/auth/platform-invite/callback",
    PLATFORM_LOGIN_REDIRECT_URI: "https://staffhub.test/auth/platform/login/callback"
  };
  const ctx = { waitUntil() {} };

  const disabledLogin = await worker.fetch(
    new Request("https://staffhub.test/auth/platform/login"),
    { ...env, PLATFORM_TENANCY_ENABLED: "false" },
    ctx
  );
  assert.equal(disabledLogin.status, 404);

  const disabled = await worker.fetch(
    new Request(`https://staffhub.test/auth/platform-invite/start?token=${inviteToken}`),
    { ...env, PLATFORM_TENANCY_ENABLED: "false" },
    ctx
  );
  assert.equal(disabled.status, 404);

  const start = await worker.fetch(
    new Request(`https://staffhub.test/auth/platform-invite/start?token=${inviteToken}`),
    env,
    ctx
  );
  assert.equal(start.status, 302);
  const authorizeUrl = new URL(start.headers.get("location"));
  assert.equal(authorizeUrl.origin, "https://discord.com");
  assert.equal(authorizeUrl.searchParams.get("scope"), "identify");
  assert.equal(authorizeUrl.searchParams.has("token"), false);
  assert.equal(start.headers.get("referrer-policy"), "no-referrer");

  const state = authorizeUrl.searchParams.get("state");
  const setCookie = start.headers.get("set-cookie") || "";
  const cookieMatch = setCookie.match(new RegExp(`ng_platform_invite_${state}=([^;]+)`));
  assert.ok(cookieMatch, "browser nonce cookie must be bound to the OAuth state");

  let requestedScope = "identify";
  let mockIdentity = actorB;
  globalThis.fetch = async input => {
    const url = String(input);
    if (url === "https://discord.com/api/oauth2/token") {
      return new Response(JSON.stringify({
        access_token: "mock-discord-access-token-long-enough",
        token_type: "Bearer",
        scope: requestedScope
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (url === "https://discord.com/api/v10/users/@me") {
      return new Response(JSON.stringify({
        id: mockIdentity,
        username: "invitee",
        global_name: "Invitee"
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (url === "https://discord.com/api/v10/users/@me/guilds/567890123456789012/member") {
      return new Response(JSON.stringify({
        roles: ["567890123456789012", "678901234567890123"],
        nick: "Invitee",
        pending: false
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    throw new Error("Unexpected Discord request: " + url);
  };

  const callback = await worker.fetch(
    new Request(`https://staffhub.test/auth/platform-invite/callback?code=mock-code&state=${state}`, {
      headers: { Cookie: `ng_platform_invite_${state}=${cookieMatch[1]}` }
    }),
    env,
    ctx
  );
  assert.equal(callback.status, 302);
  assert.equal(callback.headers.get("location"), "https://staffhub.test/platform-onboarding.html");
  const callbackCookies = callback.headers.get("set-cookie") || "";
  const sessionMatch = callbackCookies.match(/ng_session=([^;,\s]+)/);
  assert.ok(sessionMatch, "successful invitation acceptance must issue a platform session");

  const workspace = await worker.fetch(
    new Request("https://staffhub.test/api/platform/workspace", {
      headers: { Cookie: `ng_session=${sessionMatch[1]}` }
    }),
    env,
    ctx
  );
  assert.equal(workspace.status, 200);
  const workspaceData = await workspace.json();
  assert.equal(workspaceData.organizations.length, 1);
  assert.equal(workspaceData.organizations[0].displayName, "Worker Test Organization");
  assert.deepEqual(workspaceData.organizations[0].communities, []);

  assert.equal(raw.prepare(
    "SELECT membership_role FROM organization_memberships WHERE organization_id=? AND discord_user_id=?"
  ).get("org-worker", actorB).membership_role, "member");
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM staff WHERE discord_id=?").get(actorB).n, 0);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM sessions WHERE discord_id=?").get(actorB).n, 1);
  assert.equal(raw.prepare(
    "SELECT status FROM organization_invitations WHERE invitation_id=?"
  ).get("org-invite-worker").status, "accepted");

  const loginStart = await worker.fetch(
    new Request("https://staffhub.test/auth/platform/login"),
    env,
    ctx
  );
  assert.equal(loginStart.status, 302);
  const loginAuthorize = new URL(loginStart.headers.get("location"));
  assert.equal(loginAuthorize.searchParams.get("scope"), "identify");
  const loginState = loginAuthorize.searchParams.get("state");
  const loginCookie = (loginStart.headers.get("set-cookie") || "").match(
    new RegExp(`ng_platform_login_${loginState}=([^;]+)`)
  );
  assert.ok(loginCookie);
  const loginCallback = await worker.fetch(
    new Request(`https://staffhub.test/auth/platform/login/callback?code=returning-code&state=${loginState}`, {
      headers: { Cookie: `ng_platform_login_${loginState}=${loginCookie[1]}` }
    }),
    env,
    ctx
  );
  assert.equal(loginCallback.status, 302);
  assert.equal(loginCallback.headers.get("location"), "https://staffhub.test/platform-onboarding.html");
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM sessions WHERE discord_id=?").get(actorB).n, 2);

  const nonMemberLoginStart = await worker.fetch(
    new Request("https://staffhub.test/auth/platform/login"),
    env,
    ctx
  );
  const nonMemberAuthorize = new URL(nonMemberLoginStart.headers.get("location"));
  const nonMemberState = nonMemberAuthorize.searchParams.get("state");
  const nonMemberCookie = (nonMemberLoginStart.headers.get("set-cookie") || "").match(
    new RegExp(`ng_platform_login_${nonMemberState}=([^;]+)`)
  );
  mockIdentity = actorC;
  const nonMemberCallback = await worker.fetch(
    new Request(`https://staffhub.test/auth/platform/login/callback?code=non-member-code&state=${nonMemberState}`, {
      headers: { Cookie: `ng_platform_login_${nonMemberState}=${nonMemberCookie[1]}` }
    }),
    env,
    ctx
  );
  assert.equal(nonMemberCallback.status, 403);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM sessions WHERE discord_id=?").get(actorC).n, 0);
  mockIdentity = actorB;

  raw.prepare(`
    INSERT INTO community_invitations(
      invitation_id,organization_id,community_id,invitee_discord_id,token_hash,
      invited_by_discord_id,expires_at,created_at
    ) VALUES(?,?,?,?,?,?,?,?)
  `).run("community-invite-worker", "org-worker", "community-worker", actorB,
    communityTokenHash, actorA, now + 3600, timestamp);

  requestedScope = "identify guilds.members.read";
  const communityStart = await worker.fetch(
    new Request(`https://staffhub.test/auth/platform-invite/start?token=${communityInviteToken}`),
    env,
    ctx
  );
  assert.equal(communityStart.status, 302);
  const communityAuthorize = new URL(communityStart.headers.get("location"));
  assert.equal(communityAuthorize.searchParams.get("scope"), "identify guilds.members.read");
  const communityState = communityAuthorize.searchParams.get("state");
  const communitySetCookie = communityStart.headers.get("set-cookie") || "";
  const communityCookie = communitySetCookie.match(new RegExp(`ng_platform_invite_${communityState}=([^;]+)`));
  assert.ok(communityCookie);

  const communityCallback = await worker.fetch(
    new Request(`https://staffhub.test/auth/platform-invite/callback?code=community-code&state=${communityState}`, {
      headers: { Cookie: `ng_platform_invite_${communityState}=${communityCookie[1]}` }
    }),
    env,
    ctx
  );
  assert.equal(communityCallback.status, 302);
  const communityMembership = raw.prepare(
    "SELECT status,discord_role_ids_json FROM community_memberships WHERE community_id=? AND discord_user_id=?"
  ).get("community-worker", actorB);
  assert.equal(communityMembership.status, "active");
  assert.deepEqual(JSON.parse(communityMembership.discord_role_ids_json), [
    "567890123456789012", "678901234567890123"
  ]);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM sessions WHERE discord_id=?").get(actorB).n, 3);
  const communitySessionCookie = (communityCallback.headers.get("set-cookie") || "").match(/ng_session=([^;,\s]+)/);
  assert.ok(communitySessionCookie);
  const logout = await worker.fetch(
    new Request("https://staffhub.test/auth/logout", {
      method: "POST",
      headers: {
        Cookie: `ng_session=${communitySessionCookie[1]}`,
        Origin: "https://staffhub.test",
        "Sec-Fetch-Site": "same-origin"
      }
    }),
    env,
    ctx
  );
  assert.equal(logout.status, 200);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM sessions WHERE discord_id=?").get(actorB).n, 2);

  console.log("PASS：平台邀請 OAuth 與舊版 Staff OAuth 分流");
  console.log("PASS：既有組織會員可獨立登入，未加入組織的 Discord 帳戶不能建立平台 Session");
  console.log("PASS：Feature flag 關閉時邀請入口拒絕請求");
  console.log("PASS：邀請 token 不會進入 Discord OAuth URL，且回應禁止 Referrer");
  console.log("PASS：OAuth state 綁定瀏覽器 Cookie");
  console.log("PASS：成功接受後建立獨立平台 Session 並導向工作空間");
  console.log("PASS：工作空間 API 可顯示沒有已分配社群的組織");
  console.log("PASS：社群邀請要求 guilds.members.read 並核實實際 Discord 會員資格");
} finally {
  globalThis.fetch = originalFetch;
  raw.close();
}
