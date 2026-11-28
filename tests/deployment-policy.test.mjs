import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const deploy = readFileSync(".github/workflows/deploy.yml", "utf8");
assert.match(deploy, /pull-requests:\s*read/);
assert.match(deploy, /Require a merged pull request for production deployment/);
assert.match(deploy, /commits\/\$\{GITHUB_SHA\}\/pulls/);
assert.ok(deploy.includes('(.base.ref == "main" or .base.ref == "feature/v0.2") and .merged_at != null'));
assert.match(deploy, /Production deployment is blocked/);
assert.ok(deploy.indexOf("Require a merged pull request") < deploy.indexOf("name: Test"));
console.log("PASS：正式部署必須對應已合併至 main 或 feature/v0.2 的 Pull Request");
