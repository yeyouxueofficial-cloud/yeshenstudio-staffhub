import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const workflow = fs.readFileSync(".github/workflows/production-smoke-test.yml", "utf8");

test("production smoke test runs after a successful main deploy and on initial installation", () => {
  assert.match(workflow, /workflow_run:/);
  assert.match(workflow, /Deploy Cloudflare Worker/);
  assert.match(workflow, /conclusion == 'success'/);
  assert.match(workflow, /head_branch == 'main'/);
  assert.match(workflow, /paths:[\s\S]*production-smoke-test\.yml/);
});

test("production smoke test verifies versioned HTML and protects unauthenticated APIs", () => {
  assert.match(workflow, /BASE_URL: https:\/\/staffhub\.yeshenstudio\.workers\.dev/);
  assert.match(workflow, /package\.json/);
  assert.match(workflow, /id=\\\"app-version\\\">v\$VERSION/);
  assert.match(workflow, /\/api\/notifications/);
  assert.match(workflow, /\/api\/search\?q=staff/);
  assert.match(workflow, /STATUS.*401/);
});
