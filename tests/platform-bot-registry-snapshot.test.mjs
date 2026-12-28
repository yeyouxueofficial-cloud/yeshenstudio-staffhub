import test from "node:test";
import assert from "node:assert/strict";
import { handleBotRegistrySnapshotRequest } from "../src/platform/bot-registry-snapshot.js";

const SECRET = "test-only-registry-sync-secret-which-is-long-enough";
const PATH = "/api/internal/bot/registry-snapshot";
const hex = bytes => [...new Uint8Array(bytes)].map(value => value.toString(16).padStart(2, "0")).join("");

async function hmac(value) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(SECRET),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}

async function signedRequest({ timestamp = String(Math.floor(Date.now() / 1000)), nonce = "a".repeat(32), signature } = {}) {
  const signed = [timestamp, nonce, "GET", PATH].join("\n");
  return new Request("https://staffhub.example" + PATH, {
    method: "GET",
    headers: {
      "X-YeShen-Timestamp": timestamp,
      "X-YeShen-Nonce": nonce,
      "X-YeShen-Signature": signature || await hmac(signed)
    }
  });
}

function fixture(rowsFor = () => []) {
  const queries = [];
  const nonceClaims = new Map();
  return {
    queries,
    nonceClaims,
    DB: {
      prepare(sql) {
        queries.push(sql);
        return {
          sql,
          values: [],
          bind(...values) {
            return { sql, values };
          },
          async all() {
            return { results: rowsFor(sql) };
          }
        };
      },
      async batch(statements) {
        const now = statements[0]?.values?.[0];
        for (const [nonce, expiresAt] of nonceClaims) {
          if (expiresAt <= now) nonceClaims.delete(nonce);
        }
        const [nonce, createdAt, expiresAt] = statements[1]?.values || [];
        const duplicate = nonceClaims.has(nonce);
        if (!duplicate) nonceClaims.set(nonce, expiresAt);
        return [
          { meta: { changes: 0 } },
          { meta: { changes: duplicate ? 0 : 1, last_row_id: 0 } }
        ];
      }
    }
  };
}

test("signed bot registry snapshot returns the canonical tenant data contract", async () => {
  const db = fixture(sql => sql.includes("FROM organizations") ? [{
    organization_id: "org_a", slug: "org-a", display_name: "Org A", status: "active"
  }] : []);
  const request = await signedRequest();
  const response = await handleBotRegistrySnapshotRequest(request, {
    BOT_REGISTRY_SYNC_SECRET: SECRET,
    BOT_REGISTRY_SYNC_KEY_ID: "key-v1",
    DB: db.DB
  });

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
  const body = await response.text();
  const signature = response.headers.get("x-ye-shen-snapshot-signature");
  const timestamp = response.headers.get("x-ye-shen-snapshot-timestamp");
  const nonce = response.headers.get("x-ye-shen-snapshot-nonce");
  assert.equal(signature, await hmac([timestamp, nonce, body].join("\n")));

  const snapshot = JSON.parse(body);
  assert.equal(snapshot.schemaVersion, 1);
  assert.equal(snapshot.signatureKeyId, "key-v1");
  assert.equal(snapshot.organizations[0].organization_id, "org_a");
  assert.ok(Array.isArray(snapshot.organizationMemberships));
  assert.ok(Array.isArray(snapshot.communities));
  assert.ok(Array.isArray(snapshot.communityMemberships));
  assert.ok(Array.isArray(snapshot.communityRoles));
  assert.ok(Array.isArray(snapshot.communityRolePermissions));
  assert.ok(Array.isArray(snapshot.moduleEntitlements));
  assert.ok(Array.isArray(snapshot.accessGrants));
  assert.ok(Array.isArray(snapshot.accessGrantActions));
  assert.ok(Date.parse(snapshot.validUntil) > Date.parse(new Date().toISOString()));
  assert.equal(db.queries.filter(sql => /^SELECT/i.test(sql.trim())).length, 9);
  assert.equal(db.queries.some(sql => /sessions|oauth_states|token_hash|access_token/i.test(sql)), false);
});

test("snapshot endpoint rejects invalid signatures and stale timestamps without claiming their nonces", async () => {
  const db = fixture();
  const env = { BOT_REGISTRY_SYNC_SECRET: SECRET, DB: db.DB };
  const badSignature = await signedRequest({ signature: "0".repeat(64) });
  assert.equal((await handleBotRegistrySnapshotRequest(badSignature, env)).status, 401);

  const stale = await signedRequest({ timestamp: String(Math.floor(Date.now() / 1000) - 120) });
  assert.equal((await handleBotRegistrySnapshotRequest(stale, env)).status, 401);
  assert.equal(db.nonceClaims.size, 0);
});

test("snapshot endpoint is hidden when the service secret is not configured", async () => {
  const request = await signedRequest();
  assert.equal((await handleBotRegistrySnapshotRequest(request, { DB: fixture().DB })).status, 404);
});

test("snapshot endpoint rejects oversized table results rather than sending partial registry state", async () => {
  const db = fixture(sql => sql.includes("FROM organizations") ? Array.from({ length: 50001 }, () => ({})) : []);
  const request = await signedRequest();
  const response = await handleBotRegistrySnapshotRequest(request, {
    BOT_REGISTRY_SYNC_SECRET: SECRET,
    DB: db.DB
  });
  assert.equal(response.status, 503);
});

test("snapshot handler ignores unrelated routes and rejects non-GET access", async () => {
  assert.equal(await handleBotRegistrySnapshotRequest(
    new Request("https://staffhub.example/health"), {}
  ), null);
  const request = new Request("https://staffhub.example" + PATH, { method: "POST" });
  assert.equal((await handleBotRegistrySnapshotRequest(request, {
    BOT_REGISTRY_SYNC_SECRET: SECRET
  })).status, 404);
});


test("signed snapshot exports populated tenant rows in the exact Bot registry contract", async () => {
  const now = Math.floor(Date.now() / 1000);
  const timestamp = new Date(now * 1000).toISOString();
  const ownerId = "12345678901234567";
  const guildId = "22345678901234567";
  const roleId = "32345678901234567";
  const channelId = "42345678901234567";
  const organizationId = "org_customer_a";
  const communityId = "community_customer_a";
  const db = fixture(sql => {
    if (sql.includes("FROM organizations")) return [{
      organization_id: organizationId, slug: "customer-a",
      display_name: "Customer A", status: "active",
      created_at: timestamp, updated_at: timestamp
    }];
    if (sql.includes("FROM organization_memberships")) return [{
      organization_id: organizationId, discord_user_id: ownerId,
      membership_role: "owner", status: "active",
      created_at: timestamp, updated_at: timestamp
    }];
    if (sql.includes("FROM communities")) return [{
      community_id: communityId, organization_id: organizationId,
      discord_guild_id: guildId, display_name: "Customer A Community",
      status: "active", created_at: timestamp, updated_at: timestamp
    }];
    if (sql.includes("FROM community_memberships")) return [{
      community_id: communityId, organization_id: organizationId,
      discord_user_id: ownerId, status: "active", permission_version: 1,
      discord_role_ids_json: JSON.stringify([roleId]),
      roles_checked_at: now, roles_verified_at: now,
      joined_at: null, last_verified_at: timestamp,
      created_at: timestamp, updated_at: timestamp
    }];
    if (sql.includes("FROM community_roles")) return [{
      community_id: communityId, discord_role_id: roleId,
      display_name: "Community Owner", rank: 100, status: "active",
      created_at: timestamp, updated_at: timestamp
    }];
    if (sql.includes("FROM community_role_permissions")) return [{
      community_id: communityId, discord_role_id: roleId,
      permission: "support.tickets.manage", granted: 1,
      updated_by_discord_id: ownerId, updated_at: timestamp
    }];
    if (sql.includes("FROM module_entitlements")) return [{
      community_id: communityId, module_key: "support", status: "enabled",
      configuration_json: JSON.stringify({ categoryId: channelId }),
      starts_at: null, expires_at: null,
      updated_by_discord_id: ownerId, updated_at: timestamp
    }];
    return [];
  });
  const response = await handleBotRegistrySnapshotRequest(
    await signedRequest(),
    {
      BOT_REGISTRY_SYNC_SECRET: SECRET,
      BOT_REGISTRY_SYNC_KEY_ID: "key-v1",
      DB: db.DB
    }
  );

  assert.equal(response.status, 200);
  const snapshot = JSON.parse(await response.text());
  assert.equal(snapshot.organizations[0].organization_id, organizationId);
  assert.equal(snapshot.organizationMemberships[0].discord_user_id, ownerId);
  assert.equal(snapshot.communities[0].discord_guild_id, guildId);
  assert.equal(snapshot.communityMemberships[0].roles_verified_at, now);
  assert.deepEqual(JSON.parse(snapshot.communityMemberships[0].discord_role_ids_json), [roleId]);
  assert.equal(snapshot.communityRoles[0].discord_role_id, roleId);
  assert.equal(snapshot.communityRolePermissions[0].granted, 1);
  assert.equal(snapshot.moduleEntitlements[0].configuration_json, JSON.stringify({ categoryId: channelId }));
});


test("snapshot endpoint rejects a replayed valid request nonce before returning registry data", async () => {
  const db = fixture();
  const env = {
    BOT_REGISTRY_SYNC_SECRET: SECRET,
    BOT_REGISTRY_SYNC_KEY_ID: "key-v1",
    DB: db.DB
  };
  const firstRequest = await signedRequest({ nonce: "b".repeat(32) });
  const replayedRequest = await signedRequest({ nonce: "b".repeat(32) });

  const first = await handleBotRegistrySnapshotRequest(firstRequest, env);
  const replay = await handleBotRegistrySnapshotRequest(replayedRequest, env);
  assert.equal(first.status, 200);
  assert.equal(replay.status, 401);
  assert.equal(db.nonceClaims.size, 1);
});

test("snapshot endpoint fails closed when atomic nonce storage is unavailable", async () => {
  const request = await signedRequest({ nonce: "c".repeat(32) });
  const response = await handleBotRegistrySnapshotRequest(request, {
    BOT_REGISTRY_SYNC_SECRET: SECRET,
    DB: { prepare: () => ({ bind: () => ({}) }) }
  });
  assert.equal(response.status, 503);
});
