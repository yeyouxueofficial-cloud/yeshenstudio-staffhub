import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync("public/index.html", "utf8");
const app = readFileSync("public/app.js", "utf8");

test("主前端 JavaScript 必須可被瀏覽器解析", () => {
  assert.doesNotThrow(() => new vm.Script(app), "public/app.js contains a JavaScript syntax error");
});

test("平台社群管理頁面提供租戶、角色、模組及審計操作入口", () => {
  assert.match(html, /id="platform-admin-category"/);
  assert.match(html, /data-tab="platform-admin"/);
  assert.match(html, /id="platform-admin-panel"/);
  for (const id of [
    "platform-community-select", "platform-community-select-button",
    "platform-roles-sync", "platform-role-select", "platform-role-permissions",
    "platform-role-save", "platform-support-status", "platform-support-category",
    "platform-support-starts", "platform-support-expires",
    "platform-support-save", "platform-audit-list", "platform-audit-refresh",
    "platform-audit-prev", "platform-audit-next", "platform-audit-page",
    "platform-members-section", "platform-member-discord-id", "platform-member-grant",
    "platform-member-status", "platform-member-list",
    "platform-organization-members-section", "platform-organization-members-refresh",
    "platform-organization-members-status", "platform-organization-member-list", "platform-organization-members-more",
    "platform-member-prev", "platform-member-next", "platform-member-page",
    "platform-community-lifecycle-section", "platform-community-lifecycle-status",
    "platform-community-suspend"
  ]) {
    assert.ok(html.includes('id="' + id + '"'), "missing platform admin control: " + id);
  }
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(ids.length, new Set(ids).size, "main page element IDs must remain unique");
});

test("平台管理 UI 使用伺服器租戶 API，並保留伺服器端權限邊界", () => {
  for (const route of [
    "/api/platform/tenants", "/api/platform/tenant/select",
    "/api/platform/tenant/context", "/api/platform/community/roles",
    "/api/platform/community/roles/sync",
    "/api/platform/community/modules",
    "/api/platform/community/modules/support",
    "/api/platform/community/members",
    "/api/platform/organization/members",
    "/api/platform/organization/communities/suspend",
    "/api/platform/community/audit"
  ]) {
    assert.ok(app.includes(route), "missing platform tenant API call: " + route);
  }
  assert.match(app, /platformAdminContext\.isOrganizationOwner/);
  assert.match(app, /platformAdminContext\.permissions\?\.includes\("modules\.manage"\)/);
  assert.match(app, /escapeHtml\(tenant\.organizationName \+ " · " \+ tenant\.communityName\)/);
  assert.match(app, /escapeHtml\(JSON\.stringify\(event\.details/);
  assert.match(app, /formatLogTime\(event\.createdAt\)/);
  assert.match(app, /module\.effectiveStatus \|\| module\.status/);
  assert.match(app, /grantPlatformCommunityMember/);
  assert.match(app, /handlePlatformCommunityMemberAction/);
  assert.match(app, /handlePlatformOrganizationMemberAction/);
  assert.match(app, /suspendPlatformAdminCommunity/);
  assert.match(app, /platform-community-suspend/);
  assert.match(app, /platformAdminContext\.isOrganizationOwner/);

  assert.match(app, /loadMorePlatformOrganizationMembers/);
  assert.match(app, /platform-organization-members-more/);
  assert.match(app, /nextCursor/);
  assert.match(app, /organization\/members/);
  assert.match(app, /data-organization-member-restore/);
  assert.match(app, /organization\/members/);
  assert.match(app, /恢復此成員的整個組織存取權/);
  assert.match(app, /組織存取已暫停/);
  assert.match(app, /const actionDisabled = !organizationActive/);
  assert.match(app, /translateUiText\(member\.organizationRole ===/);
  assert.ok(app.includes('"組織成員"'));
  assert.match(app, /translateUiText\("尚未核實"\)/);
  assert.match(app, /translateUiText\("已向 Discord 重新核實並恢復此社群的存取權。"\)/);
  assert.match(app, /action !== "suspend" && action !== "restore"/);
  assert.match(app, /changePlatformMemberPage\(1\)/);
  assert.match(app, /community\/members/);
  assert.match(app, /尚未生效/);
  assert.match(app, /已到期/);
  assert.match(app, /設定異常/);
  assert.match(app, /fetchPlatformAdminAuditPage\(cursor\)/);
  assert.match(app, /platformAuditCursorStack\[nextIndex \+ 1\]/);
  assert.match(app, /changePlatformAuditPage\(-1\)/);
  assert.match(app, /changePlatformAuditPage\(1\)/);
  assert.doesNotMatch(app, /toLocaleString\(\)/);
});
