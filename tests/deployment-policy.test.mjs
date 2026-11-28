import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const deploy = readFileSync(".github/workflows/deploy.yml", "utf8");
assert.match(deploy, /pull-requests:\s*read/);
assert.match(deploy, /Require a merged pull request for production deployment/);
assert.match(deploy, /commits\/\$\{GITHUB_SHA\}\/pulls/);
assert.ok(deploy.includes('(.base.ref == "main" or .base.ref == "feature/v0.2") and .merged_at != null'));
assert.match(deploy, /Production deployment is blocked/);
assert.ok(deploy.indexOf("Require a merged pull request") < deploy.indexOf("name: Test"));

const tokenBinding = /CLOUDFLARE_API_TOKEN:\s*\$\{\{\s*secrets\.CLOUDFLARE_D1_API_TOKEN\s*\}\}/g;
assert.equal((deploy.match(tokenBinding) || []).length, 4,
  "the preflight, both D1 operations, and Worker deploy must all use CLOUDFLARE_D1_API_TOKEN");
assert.match(deploy, /Verify Cloudflare deployment token is configured/);
assert.match(deploy, /Missing repository secret CLOUDFLARE_D1_API_TOKEN/);
assert.doesNotMatch(deploy, /secrets\.CLOUDFLARE_API_TOKEN/,
  "never reference a second, undefined Cloudflare secret");

console.log("PASS：正式部署必須對應已合併至 main 或 feature/v0.2 的 Pull Request");
console.log("PASS：D1 及 Worker 部署共用同一 Cloudflare Token，並在修改遠端資料庫前檢查 Secret");
