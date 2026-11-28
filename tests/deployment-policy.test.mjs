import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const deploy = readFileSync(".github/workflows/deploy.yml", "utf8");
const ci = readFileSync(".github/workflows/ci.yml", "utf8");
const security = readFileSync("SECURITY.md", "utf8");
assert.match(deploy, /pull-requests:\s*read/);
assert.match(deploy, /Require a merged pull request for production deployment/);
assert.match(deploy, /commits\/\$\{GITHUB_SHA\}\/pulls/);
assert.ok(deploy.includes('(.base.ref == "main") and .merged_at != null'));
assert.ok(!deploy.includes("feature/v0.2"), "legacy version branch must not trigger production deployments");
assert.ok(deploy.split("branches:")[1]?.trim().startsWith("- main"), "only main may trigger production deployments");
assert.ok(deploy.includes("if: github.ref == 'refs/heads/main'"), "manual workflow dispatch must be restricted to main");
assert.match(deploy, /Production deployment is blocked/);
assert.ok(deploy.indexOf("Require a merged pull request") < deploy.indexOf("name: Test"));

const migrationFallback = /CLOUDFLARE_API_TOKEN:\s*\$\{\{\s*secrets\.CLOUDFLARE_D1_MIGRATION_TOKEN\s*\|\|\s*secrets\.CLOUDFLARE_D1_API_TOKEN\s*\}\}/g;
const deployFallback = /CLOUDFLARE_API_TOKEN:\s*\$\{\{\s*secrets\.CLOUDFLARE_WORKER_DEPLOY_TOKEN\s*\|\|\s*secrets\.CLOUDFLARE_D1_API_TOKEN\s*\}\}/g;
assert.equal((deploy.match(migrationFallback) || []).length, 2, "both D1 operations must prefer the dedicated migration token");
assert.equal((deploy.match(deployFallback) || []).length, 2, "dry-run and Worker deploy must prefer the dedicated deploy token");
assert.match(deploy, /CLOUDFLARE_D1_MIGRATION_TOKEN/);
assert.match(deploy, /CLOUDFLARE_WORKER_DEPLOY_TOKEN/);
assert.match(deploy, /legacy fallback is temporary/);
assert.doesNotMatch(deploy, /secrets\.CLOUDFLARE_API_TOKEN/, "never reference an undefined Cloudflare secret");

assert.match(ci, /npm audit --audit-level=high/);
assert.match(deploy, /npm audit --audit-level=high/);
assert.match(deploy, /npx wrangler deploy --dry-run/);
assert.ok(deploy.indexOf("name: Audit dependencies") < deploy.indexOf("name: Validate Worker deployment build"));
assert.ok(deploy.indexOf("name: Validate Worker deployment build") < deploy.indexOf("name: Reconcile verified legacy D1 migration history"));
assert.match(security, /staffhub\.yeshenstudio\.workers\.dev/);
assert.match(security, /CLOUDFLARE_WORKER_DEPLOY_TOKEN/);
assert.match(security, /CLOUDFLARE_D1_MIGRATION_TOKEN/);

console.log("PASS：正式部署只由 main 分支觸發，且必須對應已合併至 main 的 Pull Request");
console.log("PASS：D1 Migration 與 Worker 部署優先使用分離 Token，舊 Token 僅作過渡回退");
console.log("PASS：CI 及正式部署均執行高危依賴審計，部署前執行 Wrangler dry-run");
console.log("PASS：安全文件使用正確正式主機名稱並記錄 Token 遷移要求");