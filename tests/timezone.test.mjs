import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync("public/time.js", "utf8");
const calendarExportSource = readFileSync("public/calendar-export.js", "utf8");
assert.doesNotMatch(calendarExportSource, /X-WR-TIMEZONE|Asia\//);
assert.match(calendarExportSource, /X-WR-CALDESC:Timed events use UTC\+8 input and UTC timestamps/);
assert.doesNotMatch(source, /timeZone\s*:|Asia\//);
for (const path of ["README.md", "SECURITY.md", "SECURITY_TEST_PLAN.md", "docs/LOG_RETENTION_POLICY.md", "docs/SETUP.md", "docs/VERSION_AUDIT.md"]) {
  const content = readFileSync(path, "utf8");
  assert.doesNotMatch(content, /\bHKT\b|Asia\//, path + " must use UTC+8 terminology");
}
const window = {};
vm.runInNewContext(source, { window, Intl, Date, Number, String, RegExp });

assert.equal(window.formatUtc8DateTime("2026-11-24T00:00:00.000Z"), "2026-11-24 • 08:00 • UTC+8");
assert.equal(window.parseUtc8DateTimeLocal("2026-11-24T21:30"), "2026-11-24T13:30:00.000Z");
assert.throws(() => window.parseUtc8DateTimeLocal("not-a-date"));

const app = readFileSync("public/app.js", "utf8");
const pollSource = readFileSync("public/polls.js", "utf8");
const html = readFileSync("public/index.html", "utf8");
const privacy = readFileSync("public/privacy.js", "utf8");
const privacyHtml = readFileSync("public/privacy.html", "utf8");
assert.doesNotMatch(app, /toLocaleString\(\)/);
assert.doesNotMatch(pollSource, /toLocaleString\(\)/);
assert.match(html, /<script src="\/time\.js\?v=[^"]+"><\/script>\s*<script src="\/polls\.js\?v=[^"]+"><\/script>/);
assert.match(html, /開始時間（UTC\+8，可留空）/);
assert.match(html, /結束時間（UTC\+8，可留空）/);
for (const id of ["suggestion-search","suggestion-status","suggestion-prev","suggestion-next","poll-search","poll-status","poll-prev","poll-next"]) {
  assert.match(html, new RegExp(`id="${id}"`));
}
const packageVersion = JSON.parse(readFileSync("package.json", "utf8")).version;
const packageLock = JSON.parse(readFileSync("package-lock.json", "utf8"));
assert.match(html, new RegExp("v" + packageVersion.replaceAll(".", "\\.")));
assert.equal(packageLock.version, packageVersion);
assert.equal(packageLock.packages[""].version, packageVersion);

assert.match(privacyHtml, /原本位於程式碼倉庫的正式 D1 匯出工作流程已移除/);
assert.match(privacyHtml, /尚未配置獨立的私有異地備份儲存及自動化流程/);
assert.doesNotMatch(privacyHtml, /Actions Artifact，Artifact 保存 90 日/);
assert.match(privacyHtml, /論壇訊息/);
assert.doesNotMatch(privacyHtml, /如日後新增備份或保存安排/);
console.log("PASS：全站日期顯示及投票時間輸入統一 UTC+8");

const styles = readFileSync("public/style.css", "utf8");
const workerSource = readFileSync("src/index.js", "utf8");
const wranglerToml = readFileSync("wrangler.toml", "utf8");
const migrationIntern = readFileSync("migrations/0016_v0534_intern_role.sql", "utf8");
assert.doesNotMatch(workerSource, /\/api\/translate/);
assert.doesNotMatch(wranglerToml, /\[ai\]/);
assert.match(privacyHtml, /固定介面文字對照表/);
assert.match(readFileSync("public/privacy.js", "utf8"), /built-in dictionary for fixed interface text/);
assert.doesNotMatch(app, /function protectLocaleText/);
assert.doesNotMatch(app, /function flushLocaleQueue/);
assert.doesNotMatch(app, /\/api\/translate/);
assert.match(app, /localeOriginals/);
assert.doesNotMatch(app, /\.discord-role-badge"/);
assert.match(workerSource, /const category = String\(data\.category \?\? current\.category\)/);
assert.match(workerSource, /const description = String\(data\.description \?\? current\.description\)/);
assert.match(workerSource, /const points = Number\(data\.points \?\? current\.points\)/);
assert.ok(workerSource.includes("INSERT INTO contribution_history"));
assert.ok(styles.includes("v0.4.28：全站黑白單色視覺系統"));
assert.ok(styles.includes("--bg: #080808"));
assert.ok(styles.includes("--text: #f5f5f5"));
assert.ok(app.includes('localStorage.getItem("ng-theme")'));
assert.ok(app.includes('root.dataset.theme = theme'));
assert.ok(html.includes('id="user-menu-theme"') === false, "主題選擇器由登入後的帳戶選單動態建立");
assert.ok(app.includes('id="user-menu-theme"'));
assert.ok(!html.includes('id="theme-toggle"'));
assert.ok(styles.includes(':root[data-theme="light"] .navigation-drawer'));
assert.ok(styles.includes(':root[data-theme="light"] .panel'));
assert.ok(app.includes('function loadPanelWithCache'));
assert.ok(app.includes('const panelLoadTtlMs = 30000'));
assert.ok(!/const initialLoads = await Promise\.allSettled/.test(app));
assert.ok(app.includes('function loadPanelForTab'));
assert.ok(!/await loadOpsLogs\(\);\s*await loadOpsSessions\(\);/.test(app));
assert.ok(app.includes("function recordPanelCacheKey"));
assert.ok(app.includes('window.indexedDB.open("nightgod-staff-record-cache", 1)'));
assert.ok(app.includes("async function fetchRecordPanel"));
assert.ok(app.includes("function restoreRecordSearchStateOnce"));
assert.ok(app.includes("function saveRecordSearchState"));
assert.ok(app.includes('restoreRecordSearchStateOnce("contributions", "contribution-search", "contribution-status", "contribution-category-filter")'));
assert.ok(app.includes('restoreRecordSearchStateOnce("suggestions", "suggestion-search", "suggestion-status")'));
assert.ok(pollSource.includes('restoreRecordSearchStateOnce("polls", "poll-search", "poll-status")'));
assert.ok(app.includes('saveRecordSearchState("contributions", "contribution-search", "contribution-status", contributionPage, "contribution-category-filter")'));
assert.ok(pollSource.includes('saveRecordSearchState("polls", "poll-search", "poll-status", pollPage)'));
assert.ok(app.includes("const cachePromise = readRecordCache(key);"));
assert.ok(app.includes("const requestPromise = api(path, { signal });"));
assert.ok(app.includes("restoreRecordPanelSnapshot(snapshot, ids, scope, sequence)"));
assert.ok(app.includes("void writeRecordCache({ key: context.key, version: 2, savedAt: Date.now(), nodes })"));
assert.ok(app.includes("list.inert = true"));
assert.ok(app.includes("list.inert = false"));
assert.ok(app.includes('list.setAttribute("aria-busy", "true")'));
assert.ok(app.includes("currentStaff?.discordId"));
assert.ok(app.includes("[...permissions].sort()"));
assert.ok(pollSource.includes('window.fetchRecordPanel("polls"'));
assert.ok(pollSource.includes('await window.saveRecordPanelCache(panel)'));
assert.ok(app.includes('scheduleRecordSearch("contributions", applyContributionFilters)'));
assert.ok(app.includes('scheduleRecordSearch("suggestions", applySuggestionFilters)'));
assert.ok(pollSource.includes('window.scheduleRecordSearch("polls", applyPollFilters, 0)'));
for (const id of ["contribution-filters","suggestion-filters","poll-filters","contribution-clear","suggestion-clear","poll-clear","contribution-count"]) {
  assert.ok(html.includes('id="' + id + '"'), "缺少搜尋及篩選控制：" + id);
}
assert.equal((html.match(/<summary>搜尋及篩選<\/summary>/g) || []).length, 3);
for (const id of ["contribution-form","suggestion-form","poll-form"]) {
  assert.match(html, new RegExp('<details id="' + id + '"'));
}
assert.ok(html.includes('data-tab="guide"'));
assert.ok(html.includes('id="guide-panel"'));
assert.ok(html.indexOf('data-tab="guide"') < html.indexOf('data-tab="workspace-home"'), "網站指南必須位於側邊選單首位");
assert.ok(html.indexOf('data-tab="workspace-home"') < html.indexOf('data-tab="guild-analytics"'), "工作總覽必須位於伺服器分析上方");
assert.ok(html.includes('data-title="工作人員列表"'));
assert.ok(html.includes('<h2>工作人員列表</h2>'));
assert.ok(html.includes('id="staff-roster-settings"'));
assert.ok(html.includes('<summary>排序及身分組篩選</summary>'));
assert.ok(html.includes('id="staff-role-filter-clear"'));
assert.ok(html.includes('class="staff-role-options"'));
assert.ok(app.includes('return "workspace-home";'));
assert.ok(app.includes('querySelectorAll(\'input[data-role-filter]:checked\')'));
assert.ok(app.includes('class="staff-discord-id"'));
assert.ok(!app.includes("staff.roleTitle) + '<br>貢獻'"));
assert.ok(app.includes('roleBadgeMarkup(staff.roleIds, staff.roleTitle)'));
assert.ok(app.includes('class="contribution-status-returned">已回退</span>'));
assert.ok(app.includes('review.reviewerRoleIds, review.reviewer_role_title'));
assert.ok(workerSource.includes('s.role_ids_json AS reviewer_role_ids_json'));
assert.ok(workerSource.includes('rb.role_ids_json AS returner_role_ids_json'));
assert.ok(workerSource.includes('returnerRoleIds: parseRoleIds'));
assert.ok(app.includes('record.returnerRoleIds'));
assert.ok(app.includes('formatLogTime(record.returned_at)'));
assert.ok(app.includes('contribution-record-person-box'));
assert.ok(app.includes('Number(record.points) > 0 ? "is-positive"'));
assert.ok(workerSource.includes('points === 0'));
assert.ok(app.includes('points === 0'));
assert.ok(workerSource.includes('roles: getCachedDiscordRoleMetadata(env)'));
assert.ok(workerSource.includes("function getCachedDiscordRoleMetadata(env)"));
assert.ok(app.includes('staff-role-filter-clear'));

assert.ok(app.includes('$("#guide-panel").hidden = tab !== "guide"'));
assert.match(html, /<select id="contrib-category">[\s\S]*<option value="其他">其他<\/option>/);
assert.ok(app.includes('$("#contrib-category").value === "其他"'));
assert.ok(app.includes('review.reviewer_nickname || review.reviewer_global_name || review.reviewer_username || review.reviewer_discord_id'));
assert.ok(workerSource.includes("LEFT JOIN staff st ON st.discord_id = r.reviewer_discord_id"));
assert.ok(workerSource.includes("st.nickname AS reviewer_nickname"));

assert.ok(html.includes("停止輸入後自動搜尋"));
assert.ok(styles.includes(".filter-disclosure"));
assert.ok(styles.includes(".records[data-cache-state=\"stale\"]::before"));
assert.ok(app.includes('class="button action-agree"'));
assert.ok(app.includes('class="button action-object"'));
assert.ok(app.includes('class="button action-return"'));
assert.ok(styles.includes(".button.action-agree"));
assert.ok(styles.includes(".button.action-object"));
assert.ok(styles.includes(".button.action-return"));
assert.ok(styles.includes(".button.danger"));
console.log("PASS：三個紀錄頁面使用按使用者及權限隔離的分頁快取；審批及刪除按鈕有獨立語義色彩");

const directInnerHtmlTargets = [...app.matchAll(/\$\("#([^"]+)"\)\.innerHTML\s*=/g)].map(match => match[1]);
const pageIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map(match => match[1]));
for (const id of directInnerHtmlTargets) {
  assert.ok(pageIds.has(id), `app.js writes innerHTML to missing element #${id}`);
}
assert.ok(pageIds.has("user-slot"), "登入後使用者名稱容器必須存在");
assert.match(html, /id="user-slot" class="user-slot"/);
console.log("PASS：所有 app.js 直接 innerHTML 寫入目標均存在於首頁 DOM");

assert.ok(html.includes('id="ops-log-monitoring"'));
assert.ok(html.includes('id="ops-log-monitoring-disclosure"'));
assert.ok(html.includes('id="ops-log-filter-disclosure"'));
assert.match(html, /<details class="ops-log-group ops-log-disclosure ops-monitoring-disclosure" id="ops-log-monitoring-disclosure">/);
assert.match(html, /<details class="ops-log-group ops-log-disclosure ops-filter-disclosure" id="ops-log-filter-disclosure">/);
assert.ok(html.includes('id="ops-log-filter-count"'));
const opsPanelMarkup = html.slice(html.indexOf('id="ops-logs-panel"'), html.indexOf('id="sessions-panel"'));
assert.ok(opsPanelMarkup.indexOf('id="ops-logs-refresh"') < opsPanelMarkup.indexOf('id="ops-logs-expand"'));
assert.ok(opsPanelMarkup.indexOf('id="ops-logs-expand"') < opsPanelMarkup.indexOf('監察及查詢'));
assert.equal((opsPanelMarkup.match(/class="ops-logs-toolbar"/g) || []).length, 1);

assert.ok(html.includes('監察及查詢'));
assert.ok(html.includes('成員活動'));
assert.ok(html.includes('操作及審計'));
assert.ok(html.includes('安全及系統'));
assert.ok(styles.includes('.ops-log-section-heading'));
assert.ok(styles.includes('max-width:calc(100% - 42px)'));

assert.ok(app.includes("function updateOpsLogFilterCount()"));
assert.ok(app.includes('updateOpsLogFilterCount();'));
assert.ok(html.includes('id="ops-log-alerts"'));
assert.ok(html.includes('id="ops-log-health"'));
assert.ok(app.includes("function renderOpsMonitoring"));
assert.ok(app.includes('visitor_key_hint?"…"+String(item.visitor_key_hint)'));
assert.ok(workerSource.includes("request_rejected"));
assert.ok(workerSource.includes('errorClass: String(error?.name || "Error")'));
assert.ok(workerSource.includes("alertSince"));
assert.ok(workerSource.includes('url.pathname === "/api/ops/logs/monitoring"'));
assert.ok(app.includes("async function loadOpsMonitoring(force = false)"));
assert.ok(app.includes('monitoringDisclosure?.addEventListener("toggle"'));
assert.ok(workerSource.includes("HAVING COUNT(*) >= CASE event_type"));
assert.doesNotMatch(workerSource, /error: String\(error\?\.message/);
console.log("PASS：後台日誌包含異常訊號與24小時統計；錯誤詳情不向前台暴露；訪客識別碼遮蔽");

// D1 備份工作流程已從程式碼倉庫移除；私隱聲明必須如實反映目前未配置自動異地備份。
assert.match(privacyHtml, /尚未配置獨立的私有異地備份儲存及自動化流程/);
assert.match(privacyHtml, /不能聲稱正式資料正持續備份至 GitHub Actions Artifact/);

const refreshMarkup = html.slice(html.indexOf('id="auth-refresh-banner"') - 80, html.indexOf('id="auth-refresh-banner"') + 500);
assert.doesNotMatch(refreshMarkup, /\\\\n/);
assert.match(refreshMarkup, /<section id="dashboard" hidden inert>\s*<div id="auth-refresh-banner"/);

assert.ok(app.includes('sessionStorage.getItem("ng-dashboard-tab")'));
assert.ok(app.includes('sessionStorage.setItem("ng-dashboard-tab", tab)'));
assert.ok(app.includes('switchTab(getSavedDashboardTab())'));
assert.ok(app.includes('DASHBOARD_TABS.has(saved)'));
assert.ok(app.includes('!can("permissions.manage")'));

const restoreBeforeAuth = app.indexOf("if (previouslyVerified) applyTabView(getSavedDashboardTab())");
const apiMeRequest = app.indexOf('const me = await api("/api/me")');
assert.ok(restoreBeforeAuth >= 0 && restoreBeforeAuth < apiMeRequest, "重新整理時應在 /api/me 回應前先顯示上次頁面");
assert.ok(app.includes("function applyTabView(tab)"));
assert.ok(app.includes('$("#dashboard").inert = true;'));
assert.ok(!app.slice(restoreBeforeAuth, apiMeRequest).includes("trackPageVisit("), "預先恢復頁面不可提前記錄瀏覽");


// v0.5.5：貢獻紀錄以完整表單修改類別、內容及分數。
assert.ok(app.includes('data-contrib-action="edit"'));
assert.ok(html.includes('id="contribution-edit-dialog"'));
assert.ok(html.includes('id="edit-contrib-category"'));
assert.ok(html.includes('id="edit-contrib-description"'));
assert.ok(html.includes('id="edit-contrib-points"'));
assert.ok(app.includes('editingContributionId = id'));
assert.ok(app.includes('JSON.stringify({staffDiscordId:record.staff_discord_id,category,description,points})'));
assert.ok(app.includes('await loadContributions(); await loadStaff();'));
assert.ok(app.includes('>回退</button>'));
assert.doesNotMatch(app, /退回／作廢|已退回／已作廢/);
assert.doesNotMatch(html, /已退回／作廢|已退回／已作廢/);

// v0.5.5：私隱聲明頁面跟隨主站 ng-theme 設定。
assert.ok(privacy.includes('localStorage.getItem("ng-theme")'));
assert.ok(privacy.includes('localStorage.setItem("ng-theme", event.target.value)'));
assert.ok(privacy.includes('event.key === "ng-theme"'));
assert.ok(privacy.includes('id="user-menu-theme"'));
assert.ok(privacyHtml.includes('/privacy.js?v='));
assert.doesNotMatch(privacyHtml, /\\\\n\\s*<li>/);

// v0.5.5：論壇及完整身分組權限管理介面。
assert.ok(html.includes('data-tab="forum"'));
assert.ok(html.includes('data-tab="permissions"'));
assert.ok(html.includes('id="forum-messages"'));
assert.ok(html.includes('id="permissions-manager-list"'));
assert.ok(app.includes('async function loadForumMessages(options = {})'));
assert.ok(app.includes("function forumMessageMarkup(message)"));
assert.ok(app.includes("loadForumMessages({ incremental: forumRefreshCount % 20 !== 0 })"));
assert.ok(workerSource.includes("WHERE m.id > ?"));
assert.ok(workerSource.includes("論壇增量游標不正確"));
assert.ok(app.includes('async function loadPermissionManagement()'));
assert.ok(workerSource.includes('if (url.pathname === "/api/forum/messages"'));
assert.ok(workerSource.includes('if (url.pathname === "/api/ops/permissions"'));
assert.ok(workerSource.includes('rolePermissionRoute'));
assert.ok(workerSource.includes('forumMessageRoute'));
assert.ok(styles.includes(".forum-messages"));
assert.match(app, /"刪除":\s*\{"zh-Hans":"删除","en":"Delete"\}/);
assert.match(app, /translateUiText\("刪除"\)/);
assert.match(app, /forum-filter-empty/);
assert.match(app, /function captureForumScrollState/);
assert.match(app, /forumLoadRequestSequence/);
assert.doesNotMatch(styles, /\.forum-messages\{[^}]*;\s*height:/);
assert.doesNotMatch(styles, /overscroll-behavior-y:contain/);
assert.match(styles, /max-height:min\(65vh,620px\)/);
assert.match(styles, /max-height:min\(58vh,460px\)/);
assert.ok(styles.includes(".permission-manager-grid"));

// v0.5.5：社群中心論壇置頂及教學文檔涵蓋最新功能。
const communityNav = html.slice(html.indexOf('<h3>社群中心</h3>'), html.indexOf('</section>', html.indexOf('<h3>社群中心</h3>')));
assert.ok(communityNav.indexOf('data-tab="forum"') < communityNav.indexOf('data-tab="suggestions"'));
assert.ok(communityNav.indexOf('data-tab="suggestions"') < communityNav.indexOf('data-tab="polls"'));
assert.ok(html.includes('<h3>4. 交流論壇</h3>'));
assert.ok(!html.includes('營運管理及後台日誌</h3>'));
assert.ok(!html.includes('在「操作及審計」區展開「詳細審計紀錄」'));
assert.ok(html.includes('可修改標題、類別、工作內容及分數'));


// v0.5.11：教學文檔章節跳轉及淺色主題標籤對比。
assert.ok(html.includes('<p class="muted">工作人員網站使用指引</p>'));
assert.doesNotMatch(html, /工作人員網站使用指引[^<]*更新至 v0\.5\.7/);
for (const id of ["guide-section-1","guide-section-2","guide-section-3","guide-section-4","guide-section-5","guide-section-6","guide-section-7","guide-section-8"]) {
  assert.ok(html.includes('id="' + id + '"'));
}
for (const id of ["guide-section-2","guide-section-3","guide-section-4","guide-section-5","guide-section-6"]) {
  assert.ok(html.includes('href="#' + id + '"'));
  assert.ok(!html.includes('href="#' + id + '" data-tab='));
}
assert.ok(html.includes('<details class="guide-nav-disclosure" id="guide-toc-disclosure">'));
assert.ok(html.includes('<a href="#guide-section-7">安全及私隱</a>'));
assert.ok(html.includes('guide-section-8'));
assert.ok(!html.includes('guide-section-9'));
assert.ok(html.includes('全部展開'));
assert.ok(html.includes('全部收合'));
assert.ok(html.includes('只顯示已配置的最高職級') || html.includes('只顯示最高職級') || html.includes('最高職級標籤'));
assert.ok(html.includes('監察及查詢'));
assert.ok(html.includes('安全及系統'));
assert.ok(styles.includes(':root[data-theme="light"] .discord-role-badge'));
assert.ok(styles.includes('color-mix(in srgb,var(--role-color,var(--line)) 65%,#333333)'));
assert.ok(styles.includes('.guide-toc a:hover,.guide-toc a:focus-visible'));

// v0.5.5：論壇作者按已配置 Discord 身分組顯示角色標籤及 Discord 原色。
assert.ok(workerSource.includes('s.role_ids_json'));
assert.ok(workerSource.includes('roleIds: parseRoleIds({ role_ids_json: message.role_ids_json })'));
assert.ok(workerSource.includes('getDiscordRoleMetadata(env)'));
assert.ok(workerSource.includes('/guilds/${guildId}/roles'));
assert.ok(workerSource.includes('color.toString(16).padStart(6, "0")'));
assert.ok(app.includes('function roleBadgeMarkup(roleIds, fallbackTitle = "")'));
const roleBadgeFunction = app.slice(app.indexOf("function roleBadgeMarkup"), app.indexOf("\nfunction ", app.indexOf("function roleBadgeMarkup") + 10));
assert.ok(roleBadgeFunction.includes(".sort((a, b) => Number(b.rank || 0) - Number(a.rank || 0))[0]"));
assert.ok(!roleBadgeFunction.includes("roles.map(role =>"));

assert.ok(app.includes('roleBadgeMarkup(message.roleIds)'));
assert.ok(app.includes('roleBadgeMarkup(staff.roleIds, staff.roleTitle)'));
assert.ok(styles.includes('.discord-role-badge'));
assert.ok(styles.includes('.contribution-status-returned'));
assert.ok(styles.includes('border-radius:999px'));
assert.ok(html.includes('淺色主題會加強淺色角色標籤的邊框對比'));


// v0.5.22：功能頁面跳轉及按需載入。
assert.ok(app.includes('$("#guide-toc")?.addEventListener("click"'));
assert.ok(app.includes('target.scrollIntoView({ behavior: "smooth", block: "start" })'));
assert.ok(app.includes('loading="lazy" decoding="async"'));
assert.ok(!/const initialLoads = await Promise\.allSettled/.test(app));
assert.ok(html.indexOf('data-tab="contributions"') < html.indexOf('data-tab="forum"'));
assert.ok(html.indexOf('data-tab="forum"') < html.indexOf('data-tab="suggestions"'));

// v0.5.22 contribution category regression checks
for (const category of ["開發工作","行政管理","社群管理","活動策劃","活動執行","技術支援","宣傳推廣","培訓工作","其他"]) {
  assert.ok(html.includes(category));
  assert.ok(app.includes(category));
}
assert.ok(app.includes("Preserve legacy categories on existing records"));

 
// v0.5.22：教學文檔重整及手機閱讀樣式
for (const phrase of ["快速入門及基本操作","安全及私隱","常見問題","回退時應提供清楚原因","UTC+8","Session Token"]) {
  assert.ok(html.includes(phrase), "教學文檔缺少內容：" + phrase);
}
assert.ok(html.includes('class="guide-hero"'));
assert.ok(html.includes('class="guide-toc guide-unified-nav"'));
assert.ok(html.includes('class="guide-faq"'));
assert.ok(styles.includes(".guide-hero"));
assert.ok(styles.includes(".guide-faq"));
console.log("PASS：v0.5.22 教學文檔章節、功能跳轉、常見問題及響應式樣式");

// v0.5.22：修正指南面板後的多餘文字，並提供日誌更新狀態。
assert.ok(!html.includes("</section>section>"), "頁面不得把多餘的 section> 顯示為文字");
assert.ok(html.includes('id="ops-logs-refresh-status"'));
assert.ok(html.includes('id="ops-logs-refresh" class="button secondary panel-refresh" type="button">重新整理</button>'));
assert.ok(app.includes('refreshButton.textContent = "載入中…";'));
assert.ok(app.includes('refreshStatus.textContent = translateUiText("最後更新：") +'));
assert.ok(app.includes('refreshButton.disabled = false;'));
assert.ok(styles.includes(".ops-logs-refresh-status"));
console.log("PASS：v0.5.22 頁面標記及後台日誌重新整理狀態");

// v0.5.22：指南導覽只保留一組整合章節導覽。
assert.ok(html.includes('aria-label="教學章節及功能導覽"'));
assert.equal((html.match(/class="guide-toc guide-unified-nav"/g)||[]).length,1);
assert.ok(!html.includes("guide-quick-links"), "不應再有重複的快速連結");
assert.ok(!html.includes("guide-feature-links"), "不應再有重複的功能連結");
for (const label of ["快速入門","工作人員列表","貢獻紀錄","交流論壇","建議中心","投票中心","安全及私隱","常見問題"]) assert.ok(html.includes(label));
assert.ok(styles.includes(".guide-unified-nav"));
console.log("PASS：v0.5.22 指南導覽已整合為單一章節網格");

// v0.5.22：移除教學文檔的營運管理章節，改善歷史紀錄及隱身控制。
assert.ok(!html.includes("營運管理工具"));
assert.ok(!html.includes('href="#guide-section-9"'));
assert.ok(html.includes('<h3>7. 安全及私隱</h3>'));
assert.ok(html.includes('<h3>8. 常見問題</h3>'));
assert.ok(app.includes("const requestPromise = api(path, { signal });"));
assert.ok(app.includes("const panelLoadTtlMs = 30000;"));
assert.ok(workerSource.includes("async function exceedsRequestBodyLimit(request, limitBytes)"));
assert.ok(app.includes("presence-toggle-button"));
assert.ok(app.includes('toggle.textContent = "更新中…";'));
assert.ok(!app.includes('input[type=checkbox][data-presence-staff]'));
console.log("PASS：v0.5.22 指南章節、歷史紀錄快取及隱身開關");

// v0.5.22：指南刪除營運管理章節；歷史頁請求不等待磁碟快取後才開始。
assert.ok(!html.includes("營運管理工具"));
const guideMarkup = html.slice(html.indexOf('id="guide-panel"'), html.indexOf('id="permissions-panel"'));
assert.ok(!guideMarkup.includes("後台日誌")); // 營運管理教學不再混入使用指南
assert.ok(app.includes("const requestPromise = api(path, { signal });"));
assert.ok(app.includes("const result = await api(\"/api/staff/\" + targetId + \"/presence\""));
assert.ok(app.includes("staff.presenceStatus = result.hidden ? null : result.presenceStatus;"));
assert.ok(workerSource.includes("presenceStatus: target.presence_status || \"offline\""));
assert.ok(workerSource.includes("await exceedsRequestBodyLimit(request, 64 * 1024)"));
assert.ok(workerSource.includes("const [reviewResult, historyResult] = await Promise.all(["));
assert.ok(workerSource.includes("const roleMetadata = getCachedDiscordRoleMetadata(env);"));
assert.ok(workerSource.includes("SELECT COUNT(*) OVER() AS _total_count,c.*,"));
assert.ok(workerSource.includes("if (!rows.results?.length && page > 1)"));
assert.ok(app.includes("Promise.race(["));
const worker = readFileSync("src/index.js", "utf8");
assert.ok(worker.includes("setTimeout(() => controller.abort(), 1500)"));
assert.ok(worker.includes("discordRoleMetadataInFlight"));
assert.ok(app.includes("recordCacheWriteCount % 25 === 0"));
assert.ok(app.includes("function isRecordCacheFresh(value)"));
assert.ok(app.includes("value?.version === 2"));
assert.ok(!app.includes("value.version === 1"));
const queryMigration = readFileSync("migrations/0014_v0520_query_indexes.sql", "utf8");
assert.ok(queryMigration.includes("idx_contribution_reviews_contribution_created"));
assert.ok(app.includes('data-presence-staff="'));
assert.ok(styles.includes(".presence-toggle-button.is-hidden"));
console.log("PASS：v0.5.22 指南移除、快取並行請求及隱身開關");


// v0.5.23：建議列表不再計算前端未使用的逐項審批數量。
const suggestionRouteStart = workerSource.indexOf('if (url.pathname === "/api/suggestions" && request.method === "GET")');
const suggestionRouteEnd = workerSource.indexOf('const suggestionRoute = url.pathname.match', suggestionRouteStart);
const suggestionListRoute = workerSource.slice(suggestionRouteStart, suggestionRouteEnd);
assert.ok(suggestionRouteStart >= 0 && suggestionRouteEnd > suggestionRouteStart, "應找到完整的建議列表 API 路由");
assert.doesNotMatch(suggestionListRoute, /SELECT COUNT\(\*\) FROM suggestion_reviews/);
assert.doesNotMatch(suggestionListRoute, /review_count/);
console.log("PASS：v0.5.23 建議列表移除未使用的逐項審批計數");


// v0.5.34：一般 HTTP 活動及訪問紀錄不得阻塞主要回應；API 操作者沿用已驗證 Session。
const observabilitySource = readFileSync("src/platform/request-observability.js", "utf8");
assert.ok(observabilitySource.includes("export const requestActorIds = new WeakMap()"));
assert.ok(observabilitySource.includes("export function scheduleBackgroundWrite(ctx, promise, label)"));
assert.ok(workerSource.includes("requestActorIds.set(request, actor.discord_id)"));
assert.ok(workerSource.includes("actorId = actorId || requestActorIds.get(request) || null"));
assert.doesNotMatch(workerSource, /if \(request\.url\.includes\("\/api\/"\) \|\| request\.url\.includes\("\/auth\/logout"\)\)\s*\{\s*actorId = await getSessionActorIdForLogging/);
assert.ok(workerSource.includes("scheduleBackgroundWrite(ctx, activityLog"));
assert.ok(workerSource.includes("scheduleBackgroundWrite(ctx, visitLog"));
assert.ok(workerSource.includes("scheduleBackgroundWrite(ctx, failureLog"));
console.log("PASS：v0.5.34 API 身分重用及背景活動日誌");


// v0.5.34：靜態資產可重用瀏覽器快取，但每次重新驗證，API 私隱政策不變。
assert.ok(workerSource.includes('"public, max-age=31536000, immutable"'));
assert.ok(workerSource.includes('"no-cache, must-revalidate"'));
assert.ok(workerSource.includes('"/calendar-export.js"'));
assert.ok(workerSource.includes('"/style.css"'));
assert.ok(workerSource.includes('"/app.js"'));
assert.doesNotMatch(workerSource, /headers\.set\("Cache-Control", "no-store, no-cache, must-revalidate"\)/);
assert.ok(workerSource.includes('"cache-control": "no-store"'));
console.log("PASS：v0.5.34 靜態資產採用可重新驗證的瀏覽器快取，API 仍禁止快取");


// v0.5.34：一般 Session 查詢同時讀取即時權限；Discord 身分組刷新後安全回退查詢。
assert.ok(workerSource.includes("effective_permissions_json"));
assert.ok(workerSource.includes("json_group_array(permission)"));
assert.ok(workerSource.includes("json_each("));
assert.ok(workerSource.includes("JSON.parse(actor.effective_permissions_json)"));
assert.ok(workerSource.includes("return loadPermissions(env.DB, roleIds)"));
console.log("PASS：v0.5.34 Session 與權限查詢合併；刷新後保留安全回退");


// v0.5.34：貢獻類別篩選、論壇工具列、帳戶登出及指南章節跳轉。
assert.ok(html.includes('id="contribution-category-filter"'));
assert.ok((html.match(/<option>培訓及支援<\/option>/g) || []).length >= 3, "新增、篩選及修改表單必須使用一致的「培訓及支援」類別");
assert.ok(!html.includes("<option>培訓工作</option>"), "不得保留舊類別名稱「培訓工作」");
assert.ok(app.includes('category: $("#contribution-category-filter")?.value || "all"'));
assert.ok(workerSource.includes('const requestedCategory = String(url.searchParams.get("category") || "").trim().slice(0, 40)'));
assert.ok(workerSource.includes('where.push("c.category=?")'));
assert.ok(app.includes('function applyForumFilters()'));
assert.ok(html.includes('id="forum-search"'));
assert.ok(html.includes('id="forum-sort"'));
assert.ok(html.includes('id="forum-latest"'));
assert.ok(app.includes('runPanelRefresh(button, action, statusNode = null)'));
assert.ok(html.includes('id="permissions-refresh" class="button secondary panel-refresh"'));
assert.ok(html.includes('id="forum-refresh" class="button secondary panel-refresh"'));
assert.ok(html.includes('id="ops-logs-refresh" class="button secondary panel-refresh"'));
assert.ok(app.includes('id="user-menu-logout"'));
assert.ok(app.includes('api("/auth/logout", { method: "POST"'));
assert.ok(html.includes('id="guide-toc-disclosure"'));
const guideNavStart = html.indexOf('id="guide-toc"');
const guideNavEnd = html.indexOf('</nav>', guideNavStart);
assert.doesNotMatch(html.slice(guideNavStart, guideNavEnd), /data-tab=/);
assert.ok(app.includes('a[href^="#guide-section-"]'));
assert.ok(app.includes('status.textContent = "正在安全登出…"'));
assert.ok(wranglerToml.includes('1116738865055682722'));
assert.ok(workerSource.includes('configuredRoleIds'));
assert.doesNotMatch(workerSource, /STAFF_SYNC_ROLES/);
assert.ok(migrationIntern.includes("'1116738865055682722', 'forum.view', 1"));
console.log("PASS：v0.5.34 貢獻類別篩選、論壇操作、頭像登出、指南跳轉及實習只讀權限");

assert.ok(app.includes('$("#suggestion-form").hidden = !can("suggestions.create")'));
assert.ok(app.includes('$("#poll-form").hidden = !can("polls.create")'));
assert.ok(styles.includes(".status-approved { color: var(--green); }"));
assert.ok(styles.includes(".status-rejected { color: #ff9292; }"));
assert.ok(styles.includes(".status-revision_requested { color: #f3cb79; }"));
assert.ok(styles.includes('.status-approved{color:var(--green)}'), "深色主題已批准狀態應維持綠色");
assert.ok(styles.includes('.status-rejected{color:#ff9292}'), "深色主題已拒絕狀態應維持紅色");
assert.ok(styles.includes('.status-revision_requested{color:#f3cb79}'), "深色主題要求修改狀態應維持黃色");
assert.ok(styles.includes(':root[data-theme="light"] .status-approved{color:#168044}'), "淺色主題已批准狀態應有可讀綠色");
assert.ok(styles.includes(':root[data-theme="light"] .status-rejected{color:#b42318}'), "淺色主題已拒絕狀態應有可讀紅色");
assert.ok(styles.includes(':root[data-theme="light"] .status-revision_requested{color:#946200}'), "淺色主題要求修改狀態應有可讀黃色");
console.log("PASS：實習只讀介面隱藏新增表單，建議狀態顏色符合規格");


assert.match(html, /夜神教伺服器後台/);
assert.doesNotMatch(html, /夜神教工作人員後台/);
assert.match(styles, /\.brand b\{white-space:nowrap/);
assert.match(html, /id="ops-performance-summary"/);
assert.match(html, /id="ops-performance-rows"/);
assert.match(app, /function recordApiPerformance/);
assert.match(app, /function parseServerTiming/);
assert.ok(app.includes("route.replace(/\\/\\d+"));
assert.match(app, /function renderOpsPerformance/);
assert.match(app, /apiPerformanceSampleLimit = 80/);
assert.match(app, /new URL\(route, window\.location\.href\)\.pathname/);
assert.match(html, /只顯示目前營運方瀏覽器工作階段/);
assert.match(app, /if \(!can\("permissions\.manage"\)\) return;/);
console.log("PASS：v0.5.47 品牌標題單行、營運方效能診斷及本機資料範圍");

const subtreeStart = app.indexOf("function translateUiSubtree(root)");
const subtreeEnd = app.indexOf("function applyUiLocale", subtreeStart);
assert.ok(subtreeStart >= 0 && subtreeEnd > subtreeStart);
assert.doesNotMatch(app.slice(subtreeStart, subtreeEnd), /const nodes = \[\]|const elements = \[/, "dynamic list translation must not allocate full node/element arrays");
const localeStart = app.indexOf("function applyUiLocale");
const localeEnd = app.indexOf("function bindUiLocale", localeStart);
assert.ok(localeStart >= 0 && localeEnd > localeStart);
assert.doesNotMatch(app.slice(localeStart, localeEnd), /const textNodes = \[\]/, "language switching must traverse text nodes in place");
assert.match(app, /data-locale-protect/);
console.log("PASS：v0.5.47 動態列表翻譯採用原位遍歷，保留自由文字保護");


assert.match(html, /id="public-settings"/);
assert.match(html, /id="public-ui-language"/);
assert.match(html, /id="public-ui-theme"/);
assert.match(html, /id="nav-open"[^>]*hidden/);
assert.match(app, /guildAvatarCheckIntervalMs = 12 \* 60 \* 60 \* 1000/);
assert.match(app, /iconHash !== savedHash || iconUrl !== savedUrl/);
assert.match(app, /fetch\("\/public\/guild-icon", \{ method: "GET", credentials: "omit" \}\)/);
assert.ok(app.includes('parsed.hostname !== "cdn.discordapp.com"'));
assert.match(app, /public-ui-language/);
assert.match(app, /public-ui-theme/);
assert.match(workerSource, /async function getDiscordGuildIconInfo/);
assert.match(wranglerToml, /\[cache\]\s*enabled = true/);
assert.match(workerSource, /12 \* 60 \* 60 \* 1000/);
assert.match(workerSource, /url\.pathname === "\/public\/guild-icon"/);
assert.doesNotMatch(workerSource, /guildIconUrl: await getDiscordGuildIconUrl/);
assert.match(workerSource, /"cache-control": "public, max-age=43200, stale-while-revalidate=300"/);
console.log("PASS：v0.5.47 登入前設定、導覽顯示及 Discord 頭像長期快取回歸檢查");
