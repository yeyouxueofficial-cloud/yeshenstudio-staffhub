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
assert.ok(!deploy.includes("\n  push:"), "production deploys must not run automatically on push");
assert.ok(deploy.includes("confirm_production_deploy:"), "manual production dispatch must require an explicit confirmation input");
assert.ok(deploy.includes('default: "no"'), "manual production dispatch must default to no");
assert.ok(deploy.includes('inputs.confirm_production_deploy == \'yes\''), "production deployment requires explicit yes confirmation");
assert.ok(deploy.includes("if: github.ref == 'refs/heads/main'"), "manual workflow dispatch must be restricted to main");
assert.match(deploy, /Production deployment is blocked/);
assert.ok(deploy.indexOf("Require a merged pull request") < deploy.indexOf("name: Test"));
assert.ok(deploy.includes("for attempt in {1..10}"), "merged PR association lookup must retry eventual consistency");
assert.match(deploy, /sleep 3/, "merged PR association lookup must wait between retries");

assert.match(deploy, /if: github\.ref == 'refs\/heads\/main' && inputs\.confirm_production_deploy == 'yes'/, "manual dispatch must be restricted to main and explicit confirmation");
assert.doesNotMatch(deploy, /CLOUDFLARE_D1_API_TOKEN/, "legacy shared Cloudflare token fallback must be removed");
assert.ok(deploy.includes("CLOUDFLARE_MIGRATION_TOKEN: ${{ secrets.CLOUDFLARE_D1_MIGRATION_TOKEN }}"));
assert.ok(deploy.includes("CLOUDFLARE_DEPLOY_TOKEN: ${{ secrets.CLOUDFLARE_WORKER_DEPLOY_TOKEN }}"));
assert.match(deploy, /Legacy shared-token fallback is disabled/);
assert.doesNotMatch(deploy, /secrets\.CLOUDFLARE_API_TOKEN/, "never reference an undefined Cloudflare secret");

assert.match(ci, /npm audit --audit-level=high/);
assert.match(deploy, /npm audit --audit-level=high/);
assert.match(deploy, /npx wrangler deploy --dry-run/);
assert.ok(deploy.indexOf("name: Audit dependencies") < deploy.indexOf("name: Validate Worker deployment build"));
assert.ok(deploy.indexOf("name: Validate Worker deployment build") < deploy.indexOf("name: Reconcile verified legacy D1 migration history"));
assert.match(security, /staffhub\.yeshenstudio\.workers\.dev/);
assert.match(security, /CLOUDFLARE_WORKER_DEPLOY_TOKEN/);
assert.match(security, /CLOUDFLARE_D1_MIGRATION_TOKEN/);
assert.match(security, /Preview URLs are public by default/);
assert.match(security, /Cloudflare Access has not been enabled/);


const wrangler = readFileSync("wrangler.toml", "utf8");
const previewMigrations = readFileSync("wrangler.preview-migrations.toml", "utf8");
const previewWorkflow = readFileSync(".github/workflows/preview-d1-migrations.yml", "utf8");
assert.match(wrangler, /^preview_urls = true$/m, "workers.dev Preview URLs must be explicitly enabled");
const previewSection = wrangler.split("[previews]")[1] || "";
assert.ok(previewSection, "Worker Previews must have an explicit configuration block");
assert.match(previewSection, /\[\[previews\.d1_databases\]\]/);
assert.match(previewSection, /binding = "DB"/);
assert.match(previewSection, /database_name = "staffhub-preview-db"/);
assert.match(previewSection, /database_id = "aca73ed5-1e6d-49f8-b3f8-92d506f56671"/);
assert.doesNotMatch(previewSection, /a9e4ded6-6c35-495b-98d8-f50a2b065cab/, "Preview must never bind to production D1");
assert.match(previewSection, /APP_ENV = "preview"/);
assert.ok(previewSection.includes('name = "LOGIN_RATE_LIMITER"') && previewSection.includes('namespace_id = "732001"'));
assert.ok(previewSection.includes('name = "WRITE_RATE_LIMITER"') && previewSection.includes('namespace_id = "732002"'));
assert.ok(previewSection.includes('name = "API_READ_RATE_LIMITER"') && previewSection.includes('namespace_id = "732003"'));
assert.doesNotMatch(previewSection, /namespace_id = "73100[123]"/, "Preview rate limits must not share production counters");
assert.match(previewMigrations, /binding = "PREVIEW_DB"/);
assert.match(previewMigrations, /database_name = "staffhub-preview-db"/);
assert.match(previewMigrations, /database_id = "aca73ed5-1e6d-49f8-b3f8-92d506f56671"/);
assert.doesNotMatch(previewMigrations, /a9e4ded6-6c35-495b-98d8-f50a2b065cab/, "Preview migrations must never target production D1");

assert.match(previewWorkflow, /branches-ignore:\s*\n\s*- main/);
for (const path of ["src/**","public/**","migrations/**","wrangler.toml","package.json","package-lock.json"]) assert.ok(previewWorkflow.includes(`- "${path}"`), `Preview deployments must rerun when ${path} changes`);
assert.match(previewWorkflow, /if: github\.ref != 'refs\/heads\/main'/);
assert.ok(previewWorkflow.includes("secrets.CLOUDFLARE_D1_MIGRATION_TOKEN"));
assert.ok(previewWorkflow.includes("secrets.CLOUDFLARE_WORKER_DEPLOY_TOKEN"));
assert.ok(previewWorkflow.includes("npx wrangler d1 migrations apply PREVIEW_DB"));
assert.ok(previewWorkflow.includes('npx wrangler preview --name "$PREVIEW_NAME"'));
assert.match(previewWorkflow, /PREVIEW_NAME=.*sed -E/);
assert.ok(previewWorkflow.includes("for attempt in {1..30}"), "Preview TLS/DNS propagation gets a bounded retry window");
assert.ok(previewWorkflow.includes("Smoke-test Preview D1 binding"));


console.log("PASS：Worker Preview 使用獨立 D1，Preview 與 Migration 均不會連接正式資料庫");
console.log("PASS：正式部署只由 main 分支觸發，且必須對應已合併至 main 的 Pull Request");
console.log("PASS：D1 Migration 與 Worker 部署只使用獨立 Token，舊共用 Token 回退已移除");
console.log("PASS：CI 及正式部署均執行高危依賴審計，部署前執行 Wrangler dry-run");
console.log("PASS：安全文件使用正確正式主機名稱並記錄 Token 遷移要求");