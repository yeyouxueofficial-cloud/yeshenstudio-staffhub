import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const workflowDir = ".github/workflows";
const workflows = readdirSync(workflowDir).filter(name => name.endsWith(".yml"));
assert.ok(workflows.length > 0, "workflow files must exist");

for (const name of workflows) {
  const source = readFileSync(join(workflowDir, name), "utf8");
  for (const line of source.split("\n").filter(value => /^\s*uses:\s*/.test(value))) {
    assert.match(
      line,
      /^\s*uses:\s*[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+@[0-9a-f]{40}(?:\s+#.*)?\s*$/,
      `External GitHub Action must be pinned to a full commit SHA: ${name}: ${line.trim()}`
    );
  }
}
console.log("PASS：所有 GitHub Actions 外部依賴均固定至完整 Commit SHA");
