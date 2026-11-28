import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const workflow = fs.readFileSync(".github/workflows/release-after-deploy.yml", "utf8");

test("production release is created only after a successful main deployment", () => {
  assert.match(workflow, /workflow_run:/);
  assert.match(workflow, /workflows:\s*\n\s*- Deploy Cloudflare Worker/);
  assert.match(workflow, /conclusion == 'success'/);
  assert.match(workflow, /head_branch == 'main'/);
  assert.match(workflow, /contents: write/);
});

test("release tags point to the exact deployed commit and the workflow never replaces an existing tag", () => {
  assert.match(workflow, /ref: \$\{\{ github\.event\.workflow_run\.head_sha \}\}/);
  assert.match(workflow, /TARGET_SHA: \$\{\{ github\.event\.workflow_run\.head_sha \}\}/);
  assert.match(workflow, /git\/ref\/tags\/\$TAG/);
  assert.match(workflow, /this workflow never moves or replaces an existing tag/);
  assert.match(workflow, /gh release create "\$TAG" --target "\$TARGET_SHA"/);
});
