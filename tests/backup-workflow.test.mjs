import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const workflow = readFileSync(".github/workflows/backup-d1.yml", "utf8");
const script = readFileSync("scripts/prepare_d1_backup.py", "utf8");
const runbook = readFileSync("docs/D1_BACKUP_RUNBOOK.md", "utf8");
assert.match(workflow, /cron: "23 19 \* \* \*"/);
assert.match(workflow, /workflow_dispatch:/);
assert.ok(workflow.includes("if: github.ref == 'refs/heads/main' && (github.event_name == 'workflow_dispatch' || vars.D1_BACKUP_SCHEDULE_ENABLED == 'true')"));
assert.match(workflow, /Run backup and repository regression tests/);
assert.match(runbook, /D1_BACKUP_SCHEDULE_ENABLED=true/);
assert.match(runbook, /UTC\+8 03:23/);
assert.match(runbook, /Public URL Access 為 Not allowed/);
assert.match(runbook, /Default jurisdiction/);
assert.match(runbook, /HeadBucket 只驗證 S3 存取/);
assert.match(runbook, /Workers R2 Storage Metadata Read/);
assert.match(runbook, /不是不可變備份/);
assert.doesNotMatch(runbook, /\bHKT\b|Asia\//);
assert.match(runbook, /Run workflow 手動執行一次/);
assert.match(runbook, /staffhub-restore-drill/);
assert.match(runbook, /不可把以下命令的目標改成正式資料庫/);
assert.match(runbook, /Time Travel/);
assert.match(runbook, /Virtual Tables/);
const migrationSql = readdirSync("migrations").filter(name => name.endsWith(".sql")).map(name => readFileSync(join("migrations", name), "utf8")).join("\n");
assert.doesNotMatch(migrationSql, /CREATE\s+VIRTUAL\s+TABLE/i, "D1 export does not support virtual tables; review backup workflow before adding one");
assert.ok(workflow.includes("actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1"));
assert.ok(workflow.includes("actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0"));
assert.match(workflow, /wrangler d1 export nightgod-staff-db --remote/);
assert.ok(workflow.indexOf("Validate age recipient before database export") < workflow.indexOf("Export remote D1"));
assert.ok(workflow.indexOf("Validate private R2 access before database export") < workflow.indexOf("Export remote D1"));
assert.match(workflow, /age -r "\$D1_BACKUP_AGE_RECIPIENT"/);
assert.match(workflow, /head-bucket/);
assert.match(workflow, /D1 export duration seconds/);
assert.match(workflow, /CLOUDFLARE_D1_BACKUP_TOKEN/);
assert.match(workflow, /CLOUDFLARE_R2_CONFIG_READ_TOKEN/);
assert.ok(workflow.includes('"${API_ROOT}/managed"'));
assert.ok(workflow.includes('"${API_ROOT}/custom"'));
assert.match(workflow, /result\.enabled == false/);
assert.match(runbook, /D1 Write/);
assert.match(runbook, /匯出期間會鎖定資料庫/);
assert.match(workflow, /R2_ACCESS_KEY_ID/);
assert.match(workflow, /R2_SECRET_ACCESS_KEY/);
assert.match(workflow, /D1_BACKUP_AGE_RECIPIENT/);
assert.match(workflow, /age -r/);
assert.ok(workflow.indexOf("age -r") < workflow.indexOf("aws s3 cp staffhub-d1-backup.tar.gz.age"));
assert.match(workflow, /head-object/);
assert.match(workflow, /verify-upload\/staffhub-d1-backup\.tar\.gz\.age/);
assert.match(workflow, /sha256sum -c/);
assert.match(workflow, /\$\{KEY\}\.sha256/);
assert.doesNotMatch(workflow, /upload-artifact/);
assert.match(script, /EXCLUDED_TABLES = \("sessions", "oauth_states"\)/);
assert.match(script, /PRAGMA defer_foreign_keys = ON/);
assert.match(script, /PRAGMA integrity_check/);
assert.match(script, /PRAGMA foreign_key_check/);
assert.match(script, /local_restore_check/);
assert.match(script, /restored_row_counts != row_counts/);
assert.match(script, /row_count_check/);
assert.match(script, /SANITIZED_COLUMNS/);
assert.ok(script.includes('"staff_sync_state": ("lease_token", "lease_expires_at")'));

const dir = mkdtempSync(join(tmpdir(), "staffhub-backup-test-"));
try {
  const input = join(dir, "source.sql");
  const output = join(dir, "safe.sql");
  const metadata = join(dir, "metadata.json");
  writeFileSync(input, [
    "PRAGMA foreign_keys=OFF;",
    "CREATE TABLE staff (id INTEGER PRIMARY KEY, name TEXT NOT NULL);",
    "INSERT INTO staff (id, name) VALUES (1, char(65));",
    "CREATE TABLE contributions (id INTEGER PRIMARY KEY, staff_id INTEGER NOT NULL REFERENCES staff(id), note TEXT NOT NULL);",
    "INSERT INTO contributions (id, staff_id, note) VALUES (1, 1, char(66));",
    "CREATE TABLE sessions (id INTEGER PRIMARY KEY, token_hash TEXT);",
    "INSERT INTO sessions (id, token_hash) VALUES (1, hex(zeroblob(16)));",
    "CREATE TABLE oauth_states (id INTEGER PRIMARY KEY, state TEXT);",
    "INSERT INTO oauth_states (id, state) VALUES (1, hex(zeroblob(16)));",
    "CREATE TABLE staff_sync_state (id TEXT PRIMARY KEY, lease_token TEXT, lease_expires_at INTEGER, last_error TEXT);",
    "INSERT INTO staff_sync_state (id, lease_token, lease_expires_at, last_error) VALUES ('guild', 'lease-secret-value', 9999999999, 'stale');"
  ].join("\n"));
  execFileSync("python3", ["scripts/prepare_d1_backup.py", "--input", input, "--output", output, "--metadata", metadata]);
  const sql = readFileSync(output, "utf8");
  const info = JSON.parse(readFileSync(metadata, "utf8"));
  assert.match(sql, /^PRAGMA defer_foreign_keys = ON;$/m);
  assert.match(sql, /CREATE TABLE contributions/);
  assert.match(sql, /CREATE TABLE staff/);
  assert.ok(sql.indexOf("CREATE TABLE staff") < sql.indexOf("INSERT INTO"), "all table definitions must precede data inserts");
  assert.doesNotMatch(sql, /^BEGIN TRANSACTION;$/m);
  assert.doesNotMatch(sql, /^COMMIT;$/m);
  assert.doesNotMatch(sql, /CREATE TABLE sessions/);
  assert.doesNotMatch(sql, /CREATE TABLE oauth_states/);
  assert.doesNotMatch(sql, /lease-secret-value/);
  assert.equal(info.table_count, 3);
  assert.equal(info.row_count, 3);
  assert.deepEqual(info.sanitized_columns, ["staff_sync_state.lease_token", "staff_sync_state.lease_expires_at"]);
  assert.equal(info.local_restore_check, "ok");
  assert.equal(info.row_count_check, "ok");
} finally {
  rmSync(dir, { recursive: true, force: true });
}

console.log("PASS：D1 備份排除 Session／OAuth state，並完成 SQLite 完整性及本機還原驗證");
