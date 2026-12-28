import test from "node:test";
import assert from "node:assert/strict";
import {
  instrumentD1,
  requestActorIds,
  requestMetrics,
  scheduleBackgroundWrite,
  withSecurityHeaders
} from "../src/platform/request-observability.js";

test("D1 instrumentation measures prepared statements and unwraps them for atomic batches", async () => {
  const calls = [];
  let boundStatement;
  const nativeStatement = {
    bind(...values) { boundStatement = { ...this, values }; return boundStatement; },
    async first() { calls.push("first"); return { id: 1 }; },
    async all() { calls.push("all"); return { results: [] }; },
    async run() { calls.push("run"); return { success: true }; }
  };
  const database = {
    prepare(sql) { calls.push(sql); return nativeStatement; },
    async batch(statements) { calls.push(statements); return []; }
  };
  const metrics = { d1Ms: 0, d1Calls: 0, d1Statements: 0, d1Pending: 0 };
  const db = instrumentD1(database, metrics);
  assert.deepEqual(await db.prepare("SELECT ?").bind(7).first(), { id: 1 });
  await db.prepare("SELECT 1").all();
  await db.prepare("UPDATE x").run();
  const wrapped = db.prepare("INSERT x").bind("value");
  await db.batch([wrapped, { sql: "native statement" }]);
  assert.deepEqual(calls.slice(-1)[0], [boundStatement, { sql: "native statement" }]);
  assert.equal(metrics.d1Calls, 4);
  assert.equal(metrics.d1Statements, 5);
  assert.equal(metrics.d1Pending, 0);
  assert.ok(metrics.d1Ms >= 0);
});

test("security headers preserve response status and add browser protections", async () => {
  const request = new Request("https://staffhub.example/api/test");
  const response = withSecurityHeaders(new Response("ok", { status: 201 }), request);
  assert.equal(response.status, 201);
  assert.equal(await response.text(), "ok");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("x-frame-options"), "DENY");
  assert.equal(response.headers.get("strict-transport-security"), "max-age=31536000");
  assert.match(response.headers.get("content-security-policy"), /frame-ancestors 'none'/);
  assert.equal(response.headers.get("permissions-policy"), "camera=(), microphone=(), geolocation=()");
});

test("request timing is attached only to the exact request object", () => {
  const request = new Request("https://staffhub.example/");
  const otherRequest = new Request("https://staffhub.example/other");
  requestMetrics.set(request, {
    startedAt: 1,
    d1Ms: 2,
    d1Calls: 3,
    d1Statements: 4,
    d1Pending: 0
  });
  const response = withSecurityHeaders(new Response(null), request);
  const otherResponse = withSecurityHeaders(new Response(null), otherRequest);
  assert.match(response.headers.get("server-timing"), /3 calls\/4 statements/);
  assert.equal(otherResponse.headers.has("server-timing"), false);
  requestActorIds.set(request, "test-actor");
  assert.equal(requestActorIds.get(request), "test-actor");
  assert.equal(requestActorIds.get(otherRequest), undefined);
});

test("background writes are registered with Worker waitUntil and awaited without a Worker context", async () => {
  let scheduled;
  const promise = Promise.resolve("saved");
  assert.equal(scheduleBackgroundWrite({ waitUntil(value) { scheduled = value; } }, promise, "test"), null);
  assert.equal(await scheduled, "saved");
  assert.equal(await scheduleBackgroundWrite(null, promise, "test"), "saved");
});
