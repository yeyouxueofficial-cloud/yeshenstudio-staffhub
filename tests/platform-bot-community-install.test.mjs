import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { webcrypto } from "node:crypto";
import { handleBotCommunityInstallRequest } from "../src/platform/bot-community-install.js";

if (!globalThis.crypto) globalThis.crypto = webcrypto;

const SECRET = "staffhub-community-install-test-secret-2026";
const GUILD = "12345678901234567";
const ACTOR = "22345678901234567";
const OWNER = "32345678901234567";
const MANAGER_ROLE = "42345678901234567";
const MEMBER_ROLE = "52345678901234567";
const PATH = "/api/internal/bot/community-install";

function createDatabase() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON");
  for (const file of [
    "migrations/0001_initial.sql",
    "migrations/0023_platform_tenancy.sql",
    "migrations/0024_community_staff_identity.sql",
    "migrations/0033_module_entitlements.sql",
    "migrations/0034_platform_audit_events.sql",
    "migrations/0035_bot_registry_nonce_replay_guard.sql"
  ]) sqlite.exec(readFileSync(file, "utf8"));

  const wrap = (sql, values = []) => ({
    sql, values,
    bind(...next) { return wrap(sql, next); },
    async first() { return sqlite.prepare(sql).get(...values) || null; },
    async all() { return { results: sqlite.prepare(sql).all(...values) }; },
    async run() {
      const result = sqlite.prepare(sql).run(...values);
      return { meta: { changes: Number(result.changes) } };
    }
  });
  return {
    sqlite,
    DB: {
      prepare(sql) { return wrap(sql); },
      async batch(statements) {
        sqlite.exec("BEGIN IMMEDIATE");
        try {
          const results = statements.map(item => {
            const result = sqlite.prepare(item.sql).run(...item.values);
            return { meta: { changes: Number(result.changes) } };
          });
          sqlite.exec("COMMIT");
          return results;
        } catch (error) {
          sqlite.exec("ROLLBACK");
          throw error;
        }
      }
    }
  };
}

function discordFetch({ roles = null, memberRoles = [MANAGER_ROLE], ownerId = OWNER, statuses = {} } = {}) {
  const catalogue = roles || [
    { id: GUILD, name: "@everyone", position: 0, permissions: "0" },
    { id: MANAGER_ROLE, name: "Guild Managers", position: 3, permissions: "32" },
    { id: MEMBER_ROLE, name: "Members", position: 1, permissions: "0" }
  ];
  return async url => {
    const parsed = new URL(String(url));
    if (statuses[parsed.pathname]) return new Response("unavailable", { status: statuses[parsed.pathname] });
    if (parsed.pathname === "/api/v10/guilds/" + GUILD) {
      return Response.json({ id: GUILD, name: "Customer Guild", owner_id: ownerId });
    }
    if (parsed.pathname === "/api/v10/guilds/" + GUILD + "/roles") {
      return Response.json(catalogue);
    }
    if (parsed.pathname === "/api/v10/guilds/" + GUILD + "/members/" + ACTOR) {
      return Response.json({ user: { id: ACTOR }, roles: memberRoles });
    }
    throw new Error("Unexpected Discord API path: " + parsed.pathname);
  };
}

async function signedRequest({ nonce = "a".repeat(48), guildId = GUILD, actorId = ACTOR, organizationId = null, alterBody = null } = {}) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const body = JSON.stringify({
    guildId, actorId,
    ...(organizationId ? { organizationId } : {})
  });
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(SECRET),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body)));
  const bodyHash = [...digest].map(value => value.toString(16).padStart(2, "0")).join("");
  const message = [timestamp, nonce, "POST", PATH, bodyHash].join("\n");
  const signature = new Uint8Array(await crypto.subtle.sign(
    "HMAC", key, new TextEncoder().encode(message)
  ));
  const signatureHex = [...signature].map(value => value.toString(16).padStart(2, "0")).join("");
  return new Request("https://staffhub.example" + PATH, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-YeShen-Timestamp": timestamp,
      "X-YeShen-Nonce": nonce,
      "X-YeShen-Signature": alterBody || signatureHex
    },
    body
  });
}

function count(db, table) {
  return Number(db.sqlite.prepare("SELECT COUNT(*) AS count FROM " + table).get().count);
}

test("signed Bot onboarding creates a verified organization and community atomically", async () => {
  const db = createDatabase();
  try {
    const response = await handleBotCommunityInstallRequest(
      await signedRequest(),
      {
        DB: db.DB,
        BOT_REGISTRY_SYNC_SECRET: SECRET,
        DISCORD_BOT_TOKEN: "test-discord-bot-token-that-is-long-enough"
      },
      { fetchImpl: discordFetch() }
    );
    const body = await response.json();
    assert.equal(response.status, 201);
    assert.equal(body.ok, true);
    assert.equal(body.guildId, GUILD);
    assert.equal(body.guildName, "Customer Guild");
    assert.equal(body.supportModuleStatus, "disabled");

    assert.equal(count(db, "organizations"), 1);
    assert.equal(count(db, "organization_memberships"), 1);
    assert.equal(count(db, "communities"), 1);
    assert.equal(count(db, "community_memberships"), 1);
    assert.equal(count(db, "community_roles"), 3);
    assert.equal(count(db, "community_role_permissions"), 1);
    assert.equal(count(db, "module_entitlements"), 1);
    assert.equal(count(db, "platform_audit_events"), 1);

    const organization = db.sqlite.prepare("SELECT * FROM organizations").get();
    assert.equal(organization.slug, "guild-" + GUILD);
    const ownerMembership = db.sqlite.prepare("SELECT * FROM organization_memberships").get();
    assert.equal(ownerMembership.discord_user_id, ACTOR);
    assert.equal(ownerMembership.membership_role, "owner");

    const community = db.sqlite.prepare("SELECT * FROM communities").get();
    assert.equal(community.discord_guild_id, GUILD);
    assert.equal(community.organization_id, organization.organization_id);
    const membership = db.sqlite.prepare("SELECT * FROM community_memberships").get();
    assert.equal(membership.discord_user_id, ACTOR);
    assert.deepEqual(JSON.parse(membership.discord_role_ids_json), [MANAGER_ROLE]);
    const module = db.sqlite.prepare("SELECT * FROM module_entitlements").get();
    assert.equal(module.status, "disabled");
    assert.equal(module.configuration_json, "{}");
    const grant = db.sqlite.prepare("SELECT * FROM community_role_permissions").get();
    assert.equal(grant.discord_role_id, MANAGER_ROLE);
    assert.equal(grant.permission, "support.tickets.manage");
    assert.equal(grant.granted, 1);
  } finally {
    db.sqlite.close();
  }
});

test("signed Bot onboarding can attach a second verified Guild to an existing organization without creating a new organization", async () => {
  const db = createDatabase();
  const organizationId = "org_existing_customer";
  const now = new Date().toISOString();
  try {
    db.sqlite.prepare(
      "INSERT INTO organizations(organization_id,slug,display_name,status,created_at,updated_at) VALUES(?,?,?,'active',?,?)"
    ).run(organizationId, "existing-customer", "Existing Customer", now, now);
    db.sqlite.prepare(
      "INSERT INTO organization_memberships(organization_id,discord_user_id,membership_role,status,created_at,updated_at) VALUES(?,?,'owner','active',?,?)"
    ).run(organizationId, ACTOR, now, now);

    const response = await handleBotCommunityInstallRequest(
      await signedRequest({ nonce: "g".repeat(48), organizationId }),
      {
        DB: db.DB,
        BOT_REGISTRY_SYNC_SECRET: SECRET,
        DISCORD_BOT_TOKEN: "test-discord-bot-token-that-is-long-enough"
      },
      { fetchImpl: discordFetch() }
    );
    const body = await response.json();
    assert.equal(response.status, 201);
    assert.equal(body.ok, true);
    assert.equal(body.organizationId, organizationId);
    assert.equal(body.organizationAttached, true);
    assert.equal(count(db, "organizations"), 1);
    assert.equal(count(db, "organization_memberships"), 1);
    assert.equal(count(db, "communities"), 1);
    assert.equal(count(db, "community_memberships"), 1);
    const community = db.sqlite.prepare("SELECT * FROM communities").get();
    assert.equal(community.organization_id, organizationId);
    const audit = db.sqlite.prepare("SELECT action,details_json FROM platform_audit_events").get();
    assert.equal(audit.action, "community_attached");
    assert.equal(JSON.parse(audit.details_json).organizationAttach, true);
  } finally {
    db.sqlite.close();
  }
});

test("Guild attachment rejects actors who are not active owners of the target organization", async () => {
  const db = createDatabase();
  const organizationId = "org_not_owned";
  const now = new Date().toISOString();
  try {
    db.sqlite.prepare(
      "INSERT INTO organizations(organization_id,slug,display_name,status,created_at,updated_at) VALUES(?,?,?,'active',?,?)"
    ).run(organizationId, "not-owned", "Not Owned", now, now);
    db.sqlite.prepare(
      "INSERT INTO organization_memberships(organization_id,discord_user_id,membership_role,status,created_at,updated_at) VALUES(?,?,'admin','active',?,?)"
    ).run(organizationId, ACTOR, now, now);

    const response = await handleBotCommunityInstallRequest(
      await signedRequest({ nonce: "h".repeat(48), organizationId }),
      {
        DB: db.DB,
        BOT_REGISTRY_SYNC_SECRET: SECRET,
        DISCORD_BOT_TOKEN: "test-discord-bot-token-that-is-long-enough"
      },
      { fetchImpl: discordFetch() }
    );
    const body = await response.json();
    assert.equal(response.status, 403);
    assert.equal(body.reason, "organization_owner_required");
    assert.equal(count(db, "organizations"), 1);
    assert.equal(count(db, "communities"), 0);
  } finally {
    db.sqlite.close();
  }
});

test("onboarding rejects a member without owner, Administrator or Manage Server rights", async () => {
  const db = createDatabase();
  try {
    const response = await handleBotCommunityInstallRequest(
      await signedRequest({ nonce: "b".repeat(48) }),
      {
        DB: db.DB,
        BOT_REGISTRY_SYNC_SECRET: SECRET,
        DISCORD_BOT_TOKEN: "test-discord-bot-token-that-is-long-enough"
      },
      { fetchImpl: discordFetch({ memberRoles: [MEMBER_ROLE] }) }
    );
    assert.equal(response.status, 403);
    assert.equal(count(db, "organizations"), 0);
    assert.equal(count(db, "communities"), 0);
  } finally {
    db.sqlite.close();
  }
});

test("onboarding refuses a second registration for the same Discord Guild without transferring ownership", async () => {
  const db = createDatabase();
  try {
    const env = {
      DB: db.DB,
      BOT_REGISTRY_SYNC_SECRET: SECRET,
      DISCORD_BOT_TOKEN: "test-discord-bot-token-that-is-long-enough"
    };
    const first = await handleBotCommunityInstallRequest(
      await signedRequest({ nonce: "c".repeat(48) }), env, { fetchImpl: discordFetch() }
    );
    assert.equal(first.status, 201);
    const second = await handleBotCommunityInstallRequest(
      await signedRequest({ nonce: "d".repeat(48) }), env, { fetchImpl: discordFetch() }
    );
    const body = await second.json();
    assert.equal(second.status, 409);
    assert.equal(body.reason, "already_registered");
    assert.equal(count(db, "organizations"), 1);
    assert.equal(count(db, "communities"), 1);
  } finally {
    db.sqlite.close();
  }
});

test("onboarding rejects invalid signatures and replays without creating rows", async () => {
  const db = createDatabase();
  try {
    const invalid = await signedRequest({ nonce: "e".repeat(48), alterBody: "0".repeat(64) });
    const invalidResponse = await handleBotCommunityInstallRequest(
      invalid,
      { DB: db.DB, BOT_REGISTRY_SYNC_SECRET: SECRET, DISCORD_BOT_TOKEN: "test-token-that-is-long-enough" },
      { fetchImpl: discordFetch() }
    );
    assert.equal(invalidResponse.status, 401);
    assert.equal(count(db, "bot_registry_sync_nonces"), 0);

    const requestOne = await signedRequest({ nonce: "f".repeat(48) });
    const requestTwo = await signedRequest({ nonce: "f".repeat(48) });
    const env = { DB: db.DB, BOT_REGISTRY_SYNC_SECRET: SECRET, DISCORD_BOT_TOKEN: "test-token-that-is-long-enough" };
    const first = await handleBotCommunityInstallRequest(requestOne, env, { fetchImpl: discordFetch() });
    const replay = await handleBotCommunityInstallRequest(requestTwo, env, { fetchImpl: discordFetch() });
    assert.equal(first.status, 201);
    assert.equal(replay.status, 401);
    assert.equal(count(db, "organizations"), 1);
  } finally {
    db.sqlite.close();
  }
});


test("internal Guild install dispatch runs before browser CSRF checks", () => {
  const source = readFileSync("src/index.js", "utf8");
  const dispatch = source.indexOf("await handleBotCommunityInstallRequest(request, env)");
  const csrf = source.indexOf("// CSRF 防護");
  assert.ok(dispatch >= 0);
  assert.ok(csrf >= 0);
  assert.ok(dispatch < csrf, "signed server-to-server onboarding must not be blocked by browser Origin checks");
});

test("unsigned and unconfigured onboarding endpoints stay hidden", async () => {
  const db = createDatabase();
  try {
    const hidden = await handleBotCommunityInstallRequest(
      new Request("https://staffhub.example" + PATH, { method: "POST", body: "{}" }),
      { DB: db.DB, DISCORD_BOT_TOKEN: "test-token-that-is-long-enough" }
    );
    const wrongMethod = await handleBotCommunityInstallRequest(
      new Request("https://staffhub.example" + PATH, { method: "GET" }),
      { DB: db.DB, BOT_REGISTRY_SYNC_SECRET: SECRET }
    );
    assert.equal(hidden.status, 404);
    assert.equal(wrongMethod.status, 404);
    assert.equal(count(db, "organizations"), 0);
  } finally {
    db.sqlite.close();
  }
});
