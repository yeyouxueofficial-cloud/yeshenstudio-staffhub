import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync("public/index.html", "utf8");
const readme = fs.readFileSync("README.md", "utf8");
const worker = fs.readFileSync("src/index.js", "utf8");
const workflow = fs.readFileSync(".github/workflows/deploy.yml", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));

test("頁尾、套件、鎖定檔及 Worker 資產版本一致", () => {
  const lock = JSON.parse(fs.readFileSync("package-lock.json", "utf8"));
  const config = fs.readFileSync("wrangler.toml", "utf8");
  const privacyHtml = fs.readFileSync("public/privacy.html", "utf8");
  assert.ok(html.includes('<span id="app-version">v' + packageJson.version + '</span>'));
  assert.equal(lock.version, packageJson.version);
  assert.equal(lock.packages[""].version, packageJson.version);
  assert.match(config, new RegExp('APP_VERSION = "' + packageJson.version + '"'));
  for (const asset of ["style.css","time.js","polls.js","calendar-export.js","calendar.js","app.js","navigation-gestures.js"]) {
    assert.ok(html.includes('/' + asset + '?v=' + packageJson.version), "index.html must version " + asset);
  }
  for (const asset of ["style.css","privacy.js","privacy.css","navigation-gestures.js"]) {
    assert.ok(privacyHtml.includes('/' + asset + '?v=' + packageJson.version), "privacy.html must version " + asset);
  }
});

test("版本化靜態資產使用 immutable 快取；HTML、錯版資產及 API 保持安全", () => {
  assert.ok(worker.includes('"/privacy.css"'), "privacy.css must receive the same version-aware cache policy");
  assert.ok(worker.includes('"/navigation-gestures.js"'), "shared navigation gestures must receive the same version-aware cache policy");
  assert.match(worker, /public, max-age=31536000, immutable/);
  assert.match(worker, /requestedVersion === String\(env\.APP_VERSION \|\| ""\)/);
  assert.match(worker, /no-cache, must-revalidate/);
  assert.ok(worker.includes('"cache-control": "no-store"'));
  assert.match(worker, /isHtmlDocument/);
});

test("網站初始版本起點及整體回撥後的版本序列正確", () => {
  assert.equal(packageJson.version, "0.5.0");
  assert.ok(readme.includes("v0.0.x"));
  assert.ok(readme.includes("v0.4.119"));
  assert.ok(readme.includes("v0.5.0"));
  assert.ok(readme.includes("v0.5.0"), "README must document the v0.5.0 milestone");
  const config = fs.readFileSync("wrangler.toml", "utf8");
  const permissions = fs.readFileSync("src/permissions.js", "utf8");
  const migration = fs.readFileSync("migrations/0020_team_calendar.sql", "utf8");
  const retentionPolicy = fs.readFileSync("docs/LOG_RETENTION_POLICY.md", "utf8");
  const securityPlan = fs.readFileSync("SECURITY_TEST_PLAN.md", "utf8");
  const migrationFiles = fs.readdirSync("migrations").filter(name => name.endsWith(".sql"));
  for (const file of migrationFiles) {
    const source = fs.readFileSync("migrations/" + file, "utf8");
    assert.doesNotMatch(source, /^-- v0[.]([56])[.]/m, file + " must use the corrected version sequence");
  }
  assert.ok(config.includes("# v0.1.7：Cloudflare 邊緣速率限制"));

  assert.ok(!config.includes("# v0.2.7："));

  assert.ok(permissions.includes("Nightgod Staff Hub v0.1"));

  assert.ok(migration.includes("-- v0.4.92："));

  assert.ok(!migration.includes("-- v0.5.92："));
  assert.ok(retentionPolicy.includes("v0.4.35"));
  assert.ok(retentionPolicy.includes("合併至 `main` 的 PR"));
  assert.ok(!retentionPolicy.includes("feature/v0.2"));
  assert.ok(securityPlan.includes("yeyouxueofficial-cloud/yeshenstudio-staffhub"));
  assert.ok(!securityPlan.includes("yeshenjiao-staff-hub"));

  const headings = readme.split(String.fromCharCode(10)).filter(line => line.startsWith("## v0.") && (line.includes("：") || line.includes(":"))).map(line => line.split(/[：:]/)[0].slice(3));
  assert.equal(new Set(headings).size, headings.length, "README must not contain duplicate version headings");
  assert.ok(html.includes('<span id="app-version">v0.5.0</span>'));
});
