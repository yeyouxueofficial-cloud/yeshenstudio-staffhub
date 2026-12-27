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
  return {
    queries,
    DB: {
      prepare(sql) {
        queries.push(sql);
        return {
          async all() {
            return { results: rowsFor(sql) };
          }
        };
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
  assert.equal(db.queries.length, 9);
  assert.equal(db.queries.some(sql => /sessions|oauth_states|token_hash|access_token/i.test(sql)), false);
});

test("snapshot endpoint rejects invalid signatures and stale timestamps", async () => {
  const env = { BOT_REGISTRY_SYNC_SECRET: SECRET, DB: fixture().DB };
  const badSignature = await signedRequest({ signature: "0".repeat(64) });
  assert.equal((await handleBotRegistrySnapshotRequest(badSignature, env)).status, 401);

  const stale = await signedRequest({ timestamp: String(Math.floor(Date.now() / 1000) - 120) });
  assert.equal((await handleBotRegistrySnapshotRequest(stale, env)).status, 401);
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
