(() => {
  const root = document.documentElement;
  const themePicker = () => document.getElementById("user-menu-theme");
  const languagePicker = () => document.getElementById("user-menu-language");
  const meta = document.querySelector('meta[name="theme-color"]');
  const guildAvatar = document.getElementById("guild-avatar");
  const guildAvatarStorageKey = "ng-discord-guild-avatar-v1";
  const guildAvatarCheckIntervalMs = 12 * 60 * 60 * 1000;
  function renderGuildAvatar(iconUrl) {
    if (!guildAvatar) return false;
    if (!iconUrl) { guildAvatar.classList.remove("has-guild-avatar"); guildAvatar.textContent = "夜"; return true; }
    let parsed;
    try { parsed = new URL(iconUrl); } catch { return false; }
    if (parsed.protocol !== "https:" || parsed.hostname !== "cdn.discordapp.com" || !parsed.pathname.startsWith("/icons/")) return false;
    const img = document.createElement("img");
    img.alt = "Discord server icon";
    img.referrerPolicy = "no-referrer";
    img.decoding = "async";
    img.addEventListener("error", () => { if (guildAvatar.firstElementChild === img) guildAvatar.textContent = "夜"; }, { once: true });
    img.src = parsed.href;
    guildAvatar.replaceChildren(img);
    guildAvatar.classList.add("has-guild-avatar");
    return true;
  }
  function loadGuildAvatar() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(guildAvatarStorageKey) || "null"); } catch {}
    if (typeof saved?.iconUrl === "string") renderGuildAvatar(saved.iconUrl);
    const checkedAt = Number(saved?.checkedAt || 0);
    const age = Date.now() - checkedAt;
    if (checkedAt > 0 && age >= 0 && age < guildAvatarCheckIntervalMs) return;
    fetch("/public/guild-icon", { method: "GET", credentials: "omit" })
      .then(response => { if (!response.ok) throw new Error("Guild icon lookup failed"); return response.json(); })
      .then(data => {
        const iconUrl = typeof data?.iconUrl === "string" ? data.iconUrl : null;
        const iconHash = typeof data?.iconHash === "string" ? data.iconHash : null;
        if (iconUrl) {
          if (!renderGuildAvatar(iconUrl)) throw new Error("Invalid guild icon URL");
        } else renderGuildAvatar(null);
        try { localStorage.setItem(guildAvatarStorageKey, JSON.stringify({ iconUrl, iconHash, checkedAt: Date.now() })); } catch {}
      })
      .catch(() => {});
  }
  loadGuildAvatar();

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  }
  function accountAvatar(staff) {
    const name = staff.globalName || staff.username || "?";
    const src = typeof staff.avatar === "string" && /^https:\/\//i.test(staff.avatar) ? staff.avatar : "";
    return src ? '<div class="avatar"><img src="' + escapeHtml(src) + '" alt="" loading="lazy" decoding="async"></div>' : '<div class="avatar">' + escapeHtml(name.slice(0,1).toUpperCase()) + '</div>';
  }
  async function loadAccountShell() {
    try {
      const response = await fetch("/api/me", { method: "GET", credentials: "same-origin", headers: { "accept": "application/json" } });
      if (!response.ok) return;
      const me = await response.json();
      if (!me?.staff) return;
      const staff = me.staff;
      const permissions = new Set(Array.isArray(me.permissions) ? me.permissions : []);
      const name = staff.globalName || staff.username || "Staff";
      document.getElementById("nav-open").hidden = false;
      document.getElementById("user-slot").innerHTML = `
        <button id="user-menu-toggle" class="user-avatar-toggle" type="button" aria-label="開啟帳戶選單" aria-haspopup="true" aria-expanded="false">${accountAvatar(staff)}<span class="user-avatar-caret" aria-hidden="true">⌄</span></button>
        <div id="user-menu-panel" class="user-menu-panel" hidden>
          <section class="user-menu-section"><h3>帳號</h3><div class="user-menu-identity">${accountAvatar(staff)}<span><b>${escapeHtml(name)}</b><small>${escapeHtml(staff.roleTitle || "工作人員")}</small></span></div>
            <dl class="user-menu-account"><div><dt>帳號名稱</dt><dd class="user-menu-account-value" data-locale-protect>${escapeHtml(staff.username || name)}</dd></div><div><dt>Discord ID</dt><dd class="user-menu-account-value"><code>${escapeHtml(staff.discordId || "—")}</code></dd></div><div><dt>目前身分</dt><dd class="user-menu-account-value">${escapeHtml(staff.roleTitle || "工作人員")}</dd></div></dl>
          </section>
          <section class="user-menu-section"><h3>主題</h3><label class="user-menu-setting"><span>顯示模式</span><select id="user-menu-theme"><option value="dark">深色</option><option value="light">淺色</option></select></label></section>
          <section class="user-menu-section"><h3>語言</h3><label class="user-menu-setting"><span>介面語言</span><select id="user-menu-language"><option value="zh-Hant">繁體中文</option><option value="zh-Hans">簡體中文</option><option value="en">English</option></select></label></section>
          <button id="user-menu-logout" class="user-menu-logout" type="button">登出</button><p id="user-menu-status" class="muted tiny" role="status" aria-live="polite"></p>
        </div>`;
      const permissionNodes = document.querySelectorAll("[data-permission]");
      permissionNodes.forEach(node => { node.hidden = !permissions.has(node.dataset.permission); });
      document.querySelectorAll("[data-permission-any]").forEach(node => {
        const required = String(node.dataset.permissionAny || "").split(",").map(value => value.trim()).filter(Boolean);
        node.hidden = !required.some(permission => permissions.has(permission));
      });
      document.querySelectorAll(".channel-navigation .nav-category").forEach(category => {
        if (category.id === "operations-category") {
          category.hidden = !permissions.has("permissions.manage");
          return;
        }
        category.hidden = !category.querySelector(".channel-link:not([hidden])");
      });
      document.getElementById("operations-category").hidden = !permissions.has("permissions.manage");
      const theme = document.getElementById("user-menu-theme");
      if (theme) theme.value = root.dataset.theme || "dark";
      const lang = document.getElementById("user-menu-language");
      if (lang) lang.value = locale;
      translateDocument();

      const openNav = () => window.staffHubNavigation?.open();
      const closeNav = (restoreFocus = false) => window.staffHubNavigation?.close({ restoreFocus });
      document.getElementById("nav-open").addEventListener("click",openNav);
      document.getElementById("nav-close").addEventListener("click",() => closeNav(true));

      document.getElementById("navigation-drawer").addEventListener("keydown",event => {
        if (event.key !== "Tab") return;
        const drawer = document.getElementById("navigation-drawer");
        const focusable = [...drawer.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
          .filter(node => !node.hidden && node.getAttribute("aria-hidden") !== "true" && node.getClientRects().length);
        if (!focusable.length) { event.preventDefault(); document.getElementById("nav-close").focus(); return; }
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (event.shiftKey && (document.activeElement === first || !drawer.contains(document.activeElement))) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !drawer.contains(document.activeElement))) {
          event.preventDefault(); first.focus();
        }
      });
      document.getElementById("navigation-drawer").addEventListener("click",event => {
        const item = event.target.closest("[data-privacy-tab]");
        if (!item || item.hidden) return;
        try { sessionStorage.setItem("ng-dashboard-tab",item.dataset.privacyTab); } catch {}
        window.location.assign("/");
      });
      document.getElementById("user-menu-toggle").addEventListener("click",event => {
        event.stopPropagation();
        const panel = document.getElementById("user-menu-panel");
        panel.hidden = !panel.hidden;
        event.currentTarget.setAttribute("aria-expanded",String(!panel.hidden));
        if (!panel.hidden) {
          document.getElementById("user-menu-theme").value = root.dataset.theme || "dark";
          document.getElementById("user-menu-language").value = locale;
        }
      });
      document.addEventListener("click",event => {
        if (!event.target.closest("#user-slot")) {
          const panel = document.getElementById("user-menu-panel");
          if (panel) panel.hidden = true;
          document.getElementById("user-menu-toggle")?.setAttribute("aria-expanded","false");
        }
      });
      document.addEventListener("keydown",event => {
        if (event.key === "Escape") {
          closeNav(true);
          const panel=document.getElementById("user-menu-panel");
          if(panel) panel.hidden=true;
          document.getElementById("user-menu-toggle")?.setAttribute("aria-expanded","false");
        }
      });
      document.getElementById("user-menu-logout").addEventListener("click",async event => {
        const button=event.currentTarget,status=document.getElementById("user-menu-status");
        button.disabled=true;status.textContent="正在安全登出…";
        try {
          const result=await fetch("/auth/logout",{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json"},body:"{}"});
          if(!result.ok) throw new Error("HTTP "+result.status);
          try { sessionStorage.removeItem("ng-session-ui-verified");sessionStorage.removeItem("ng-dashboard-tab"); } catch {}
          window.location.replace("/");
        } catch(error) { status.textContent="登出失敗："+error.message;button.disabled=false; }
      });
    } catch (error) {
      console.error("Privacy account shell failed:", error?.message || error);
    }
  }

  const translationPairs = {"主要導覽":["主要导航","Main navigation"],"工作空間頻道":["工作空间频道","Workspace channels"],"Discord 伺服器圖示":["Discord 服务器图标","Discord server icon"],"工作人員管理":["工作人员管理","STAFF MANAGEMENT"],"帳號":["账户","Account"],"帳號名稱":["账户名称","Username"],"目前身分":["当前身份","Current role"],"主題":["主题","Theme"],"顯示模式":["显示模式","Appearance"],"語言":["语言","Language"],"介面語言":["界面语言","Interface language"],"登出":["退出登录","Sign out"],"正在安全登出…":["正在安全退出…","Signing out securely…"],"登出失敗：":["退出失败：","Sign-out failed: "],"工作空間":["工作空间","WORKSPACE"],"網站指南":["网站指南","Website guide"],"總覽":["总览","Overview"],"團隊管理":["团队管理","Team management"],"社群中心":["社区中心","Community"],"公告中心":["公告中心","Announcements"],"營運管理":["运营管理","Operations"],"網站指南":["网站指南","Website guide"],"伺服器分析":["服务器分析","Server analytics"],"工作人員列表":["工作人员列表","Staff roster"],"貢獻紀錄":["贡献记录","Contributions"],"交流論壇":["交流论坛","Forum"],"建議中心":["建议中心","Suggestions"],"投票中心":["投票中心","Polls"],"權限管理":["权限管理","Permissions"],"平台社群管理":["平台社区管理","Platform communities"],"平台管理":["平台管理","Platform administration"],"後台日誌":["后台日志","Audit logs"],"登入工作階段":["登录会话","Sessions"],"權限模擬器":["权限模拟器","Permission simulator"],"打開導覽選單":["打开导航菜单","Open navigation"],"關閉導覽選單":["关闭导航菜单","Close navigation"],"已連線至夜神教工作空間":["已连接至夜神教工作空间","Connected to NightGod workspace"],"夜神教工作人員後台 · 個人資料及私隱聲明":["夜神教工作人员后台 · 个人资料及隐私声明","NightGod Staff Hub · Privacy Notice"],"切換至淺色":["切换至浅色","Switch to light"],"切換至深色":["切换至深色","Switch to dark"],"夜神教工作人員後台":["夜神教工作人员后台","NightGod Staff Hub"],"夜神教伺服器後台":["夜神教服务器后台","NightGod Staff Hub"],"個人資料及私隱聲明":["个人资料及隐私声明","Privacy Notice"],"適用於夜神教工作人員後台。最後更新：2026 年 11 月 25 日":["适用于夜神教工作人员后台。最后更新：2026 年 11 月 25 日","Applies to the NightGod Staff Hub. Last updated: 25 November 2026"],"夜神教重視工作人員的個人資料及私隱。本聲明說明工作人員後台如何收集、使用、展示及保存資料。":["夜神教重视工作人员的个人资料及隐私。本声明说明工作人员后台如何收集、使用、展示及保存数据。","NightGod values staff privacy. This notice explains how the staff hub collects, uses, displays and retains information."],"一、我們會收集哪些資料？":["一、我们会收集哪些数据？","1. What information do we collect?"],"Discord 帳戶識別資料：Discord 使用者 ID、使用者名稱及公開顯示名稱。":["Discord 账户识别资料：Discord 用户 ID、用户名及公开显示名称。","Discord account identifiers: Discord user ID, username and public display name."],"帳戶展示資料：Discord 頭像、伺服器暱稱。":["账户展示资料：Discord 头像、服务器昵称。","Account display information: Discord avatar and server nickname."],"工作人員資料：在夜神教伺服器內持有的指定職位／身分組、職級及名冊狀態。":["工作人员资料：在夜神教服务器内持有的指定职位／身份组、职级及名册状态。","Staff information: configured server roles, rank and roster status within the NightGod Discord server."],"系統操作資料：登入及登出時間、後台操作類型、操作路徑、結果狀態，以及貢獻紀錄等管理資料。":["系统操作资料：登录及退出时间、后台操作类型、操作路径、结果状态，以及贡献记录等管理数据。","System activity information: sign-in and sign-out times, action types, routes, outcomes and administrative data such as contribution records."],"論壇資料：工作人員在交流論壇發送的訊息內容、作者識別資料、建立及修改時間；相關編輯及刪除操作亦會留下審計紀錄。":["论坛资料：工作人员在交流论坛发送的消息内容、作者识别资料、创建及修改时间；相关编辑及删除操作也会留下审计记录。","Forum information: message content, author identifiers, creation and edit times. Related edits and deletions are also audited."],"網站訪問資料：公開頁面及登入後 SPA 功能頁面的訪問路徑、時間、登入帳戶（如已登入）、由網站產生的隨機訪客識別碼（資料庫只保存其雜湊值），以及瀏覽器傳送的 User-Agent 資訊（用於辨識一般瀏覽器及裝置類型）。":["网站访问资料：公开页面及登录后 SPA 功能页面的访问路径、时间、登录账户（如已登录）、由网站生成的随机访客标识码（数据库只保存其哈希值），以及浏览器发送的 User-Agent 信息（用于识别一般浏览器及设备类型）。","Website visit information: paths and times for public pages and authenticated SPA pages, signed-in account where applicable, a random visitor identifier generated by the site (only its hash is stored), and browser User-Agent information used to identify general browser and device types."],"登入使用 Discord OAuth2 的 identify 權限；系統亦會透過夜神教的 Discord Bot 核對伺服器成員及職位資料。本系統不會要求或收集你的 Discord 密碼。":["登录使用 Discord OAuth2 的 identify 权限；系统也会通过夜神教的 Discord Bot 核对服务器成员及职位资料。本系统不会要求或收集你的 Discord 密码。","Sign-in uses Discord OAuth2 with the identify scope. The NightGod Discord bot also verifies server membership and roles. We never ask for or collect your Discord password."],"二、收集資料的用途":["二、收集数据的用途","2. Why do we collect information?"],"確認登入者是否屬於獲授權的工作人員。":["确认登录者是否属于获授权的工作人员。","To verify that a signed-in user is an authorized staff member."],"建立及更新工作人員名冊、顯示職位和頭像。":["建立及更新工作人员名册、显示职位和头像。","To create and update the staff roster and display roles and avatars."],"按照職位設定管理權限，處理貢獻紀錄、建議及投票。":["按照职位设置管理权限，处理贡献记录、建议及投票。","To manage permissions by role and handle contributions, suggestions and polls."],"維持登入安全、核對職位變更，以及調查系統操作或安全事故。":["维护登录安全、核对职位变更，以及调查系统操作或安全事故。","To protect sign-in security, verify role changes and investigate system or security incidents."],"提供工作人員交流論壇，並按身分組權限管理訊息及處理不當內容。":["提供工作人员交流论坛，并按身份组权限管理消息及处理不当内容。","To provide a staff forum and moderate messages according to role permissions."],"網站訪問及操作紀錄只用於了解網站使用情況、保障帳戶安全及追查異常操作。訪客識別 Cookie 最長保存 1 年；資料庫只保存訪客識別碼的雜湊值。為防止匿名訪問追蹤被濫用，系統會將來源 IP 雜湊後用於短時間速率限制；網站不會保存原始 IP 地址或使用瀏覽器指紋識別訪客。User-Agent 只用作一般瀏覽器／裝置資訊展示。訪客其後使用 Discord 登入時，登入前同一瀏覽器的訪問紀錄可能與該 Discord 帳戶關聯。資料只應用於夜神教管理及上述相關用途，不應被用作無關目的。":["网站访问及操作记录只用于了解网站使用情况、保障账户安全及追查异常操作。访客识别 Cookie 最长保存 1 年；数据库只保存访客标识码的哈希值。为防止匿名访问追踪被滥用，系统会将来源 IP 哈希后用于短时间速率限制；网站不会保存原始 IP 地址或使用浏览器指纹识别访客。User-Agent 只用于一般浏览器／设备信息展示。访客之后使用 Discord 登录时，登录前同一浏览器的访问记录可能与该 Discord 账户关联。数据只应用于夜神教管理及上述相关用途，不应用于无关目的。","Website visit and activity logs are used only to understand site usage, protect accounts and investigate unusual activity. Visitor-identification cookies are retained for up to one year; only hashed visitor identifiers are stored in the database. To prevent abuse of anonymous visit tracking, the source IP is hashed and used for short-term rate limiting; the site does not store raw IP addresses or use browser fingerprinting. User-Agent is used only to display general browser/device information. If a visitor later signs in with Discord in the same browser, earlier visit records may be associated with that Discord account. Information must be used only for NightGod administration and the purposes described above."],"三、誰可以查看資料？":["三、谁可以查看数据？","3. Who can access the information?"],"登入後的工作人員名冊會向獲准登入後台的人員展示必要的名冊資料，例如 Discord ID、名稱、頭像、暱稱及職位。不同管理功能則按 Discord 職位及系統權限限制。":["登录后的工作人员名册会向获准登录后台的人员展示必要的名册资料，例如 Discord ID、名称、头像、昵称及职位。不同管理功能则按 Discord 职位及系统权限限制。","The staff roster displays necessary information (such as Discord ID, name, avatar, nickname and role) to authorized users. Administrative features are restricted by Discord roles and system permissions."],"網站訪問及系統操作日誌只開放予營運方查看。具備相應管理權限的人員可能因處理職務而接觸其他管理資料。請勿擅自複製、公開、轉發或用於私人用途。":["网站访问及系统操作日志只开放给运营方查看。具备相应管理权限的人员可能因处理职务而接触其他管理资料。请勿擅自复制、公开、转发或用于私人用途。","Website visit and system activity logs are visible only to operators. Staff with relevant administrative permissions may access other records as required for their duties. Do not copy, publish, forward or use information for personal purposes without authorization."],"營運方可在後台按關鍵字、Discord 使用者識別資料、操作類型及日期範圍搜尋或篩選日誌。具備相應管理權限的人員可按指定日期範圍匯出詳細管理紀錄 CSV；每次匯出均會留下操作紀錄。匯出功能每次最多涵蓋 31 日及 5,000 筆紀錄，並會再次檢查操作者權限。":["运营方可在后台按关键词、Discord 用户识别资料、操作类型及日期范围搜索或筛选日志。具备相应管理权限的人员可按指定日期范围导出详细管理记录 CSV；每次导出都会留下操作记录。导出功能每次最多涵盖 31 天及 5,000 条记录，并会再次检查操作者权限。","Operators can search or filter logs by keyword, Discord identifiers, action type and date range. Authorized staff may export detailed audit records as CSV for a specified period. Each export is logged, limited to 31 days and 5,000 records, and subject to a fresh permission check."],"四、資料保存及退群／離職":["四、数据保存及退群／离职","4. Data retention and leaving the server or staff team"],"系統會在工作人員仍符合指定職位條件時維持其啟用狀態。當 Discord 同步確認帳戶已離開伺服器，或不再持有任何已配置的工作人員職位時，系統會將其名冊狀態改為非啟用，並撤銷其現有登入工作階段。":["系统会在工作人员仍符合指定职位条件时维持其启用状态。当 Discord 同步确认账户已离开服务器，或不再持有任何已配置的工作人员职位时，系统会将其名册状态改为未启用，并撤销其现有登录会话。","A staff account remains active while it meets the configured role requirements. If Discord sync confirms that the account has left the server or no longer holds any configured staff role, the roster status is deactivated and existing sessions are revoked."],"非啟用不代表所有歷史資料即時刪除。為維持貢獻紀錄、審核脈絡及系統安全，工作人員、貢獻、投票、建議、論壇訊息及網站訪問／操作／審計日誌目前沒有統一的自動刪除期限；論壇訊息可由具備相應權限的管理員刪除。管理團隊會按管理及安全需要保存必要紀錄，並應定期檢視保存範圍及必要性。如需查詢、更正或提出刪除要求，請聯絡夜神教管理團隊，由管理團隊按實際需要及可行性處理。":["未启用不代表所有历史数据会立即删除。为维持贡献记录、审核脉络及系统安全，工作人员、贡献、投票、建议、论坛消息及网站访问／操作／审计日志目前没有统一的自动删除期限；论坛消息可由具备相应权限的管理员删除。管理团队会按管理及安全需要保存必要记录，并应定期检视保存范围及必要性。如需查询、更正或提出删除要求，请联系夜神教管理团队，由管理团队按实际需要及可行性处理。","Deactivation does not immediately delete all historical data. To preserve contribution records, review history and system security, there is currently no single automatic deletion period for staff, contributions, polls, suggestions, forum messages or website visit/activity/audit logs. Forum messages may be deleted by authorized administrators. The management team retains necessary records for administrative and security needs and should periodically review the scope and necessity of retention. Contact the NightGod management team to request access, correction or deletion; requests will be handled as appropriate and feasible."],"五、資料安全":["五、数据安全","5. Data security"],"後台設有 Discord OAuth2 登入驗證、伺服器端職位及權限檢查、登入工作階段管理，以及針對跨站寫入請求的來源檢查。系統亦設有登入及 API 請求速率限制，並使用安全相關 HTTP 回應標頭；系統會記錄成功的資料讀取、管理操作及部分被拒絕的請求，以協助追查異常情況。":["后台设有 Discord OAuth2 登录验证、服务器端职位及权限检查、登录会话管理，以及针对跨站写入请求的来源检查。系统也设有登录及 API 请求速率限制，并使用安全相关 HTTP 响应标头；系统会记录成功的数据读取、管理操作及部分被拒绝的请求，以协助追查异常情况。","The staff hub uses Discord OAuth2 authentication, server-side role and permission checks, session management and origin checks for cross-site write requests. It also applies sign-in and API rate limits and security-related HTTP response headers. Successful data reads, administrative actions and some rejected requests are logged to help investigate unusual activity."],"登入工作階段使用 HttpOnly、Secure（HTTPS）及 SameSite Cookie；閒置超過 30 分鐘會自動失效，最長有效期限為 12 小時。登出、工作人員資格失效或工作階段逾期時，伺服器會撤銷相應工作階段。":["登录会话使用 HttpOnly、Secure（HTTPS）及 SameSite Cookie；闲置超过 30 分钟会自动失效，最长有效期限为 12 小时。退出登录、工作人员资格失效或会话过期时，服务器会撤销相应会话。","Sessions use HttpOnly, Secure (HTTPS) and SameSite cookies. They expire after 30 minutes of inactivity and have a maximum lifetime of 12 hours. The server revokes sessions on sign-out, loss of staff eligibility or expiration."],"系統每日會透過 GitHub Actions 將正式 D1 的工作人員、貢獻、投票、建議、論壇訊息、訪問、操作及審計資料匯出至私有 GitHub Repository 的 Actions Artifact，Artifact 保存 90 日；備份不包含有效登入工作階段及 OAuth 授權狀態。備份會在隔離 SQLite 環境執行完整性及外鍵檢查，並使用 GitHub Actions OIDC 身分進行 Cosign 簽署及驗證。私有 Repository 的存取權限仍可能接觸備份內容；雜湊鏈及簽章用於偵測竄改，並不代表資料絕對不可竄改。":["系统每天会通过 GitHub Actions 将正式 D1 的工作人员、贡献、投票、建议、论坛消息、访问、操作及审计数据导出至私有 GitHub Repository 的 Actions Artifact，Artifact 保存 90 天；备份不包含有效登录会话及 OAuth 授权状态。备份会在隔离 SQLite 环境执行完整性及外键检查，并使用 GitHub Actions OIDC 身份进行 Cosign 签署及验证。私有 Repository 的访问权限仍可能接触备份内容；哈希链及签名用于检测篡改，并不代表数据绝对不可篡改。","Each day, GitHub Actions exports staff, contribution, poll, suggestion, forum, visit, activity and audit data from production D1 to an Actions Artifact in a private GitHub repository. Artifacts are retained for 90 days. Backups exclude active sessions and OAuth authorization state. Backups undergo integrity and foreign-key checks in an isolated SQLite environment and are signed and verified with Cosign using GitHub Actions OIDC identity. Repository access may expose backup contents. Hash chains and signatures help detect tampering but do not make data absolutely immutable."],"原本位於程式碼倉庫的正式 D1 匯出工作流程已移除。目前本系統尚未配置獨立的私有異地備份儲存及自動化流程，因此不能聲稱正式資料正持續備份至 GitHub Actions Artifact，亦不應把程式碼倉庫視為具備持續異地備份能力。此安排不會刪除或修改正式 D1 資料。恢復自動備份前，管理團隊必須先配置獨立私有儲存、最小權限憑證、加密及保留政策，並完成隔離還原演練。":["原本位于代码仓库的正式 D1 导出工作流程已移除。目前本系统尚未配置独立的私有异地备份存储及自动化流程，因此不能声称正式数据正持续备份至 GitHub Actions Artifact，也不应把代码仓库视为具备持续异地备份能力。此安排不会删除或修改正式 D1 数据。恢复自动备份前，管理团队必须先配置独立私有存储、最小权限凭证、加密及保留政策，并完成隔离还原演练。","The production D1 export workflow formerly stored in the code repository has been removed. No separate private off-site backup storage or automation is currently configured, so production data must not be described as continuously backed up to GitHub Actions Artifacts, and the code repository must not be treated as providing continuous off-site backups. This arrangement does not delete or modify production D1 data. Before automated backups are restored, the management team must configure separate private storage, least-privilege credentials, encryption and retention policies, and complete an isolated restore exercise."],"然而，網絡傳輸及電子儲存不能保證絕對安全。請妥善保管 Discord 帳戶，不要分享登入中的裝置或工作階段，也不要把後台截圖或名冊資料傳給未獲授權人士。":["然而，网络传输及电子存储不能保证绝对安全。请妥善保管 Discord 账户，不要分享已登录的设备或会话，也不要把后台截图或名册数据发送给未获授权人士。","No network transmission or electronic storage can be guaranteed completely secure. Protect your Discord account, do not share signed-in devices or sessions, and do not send screenshots or roster data to unauthorized people."],"六、查詢及聯絡":["六、查询及联系","6. Questions and contact"],"如對資料收集、使用、展示或保存方式有疑問，或希望查閱、更正資料，請透過夜神教既有的管理聯絡渠道聯絡管理團隊。請勿在公開頻道張貼 Discord ID、登入資料或其他個人資料。":["如对数据收集、使用、展示或保存方式有疑问，或希望查阅、更正数据，请通过夜神教既有的管理联系渠道联系管理团队。请勿在公开频道张贴 Discord ID、登录资料或其他个人资料。","If you have questions about data collection, use, display or retention, or wish to access or correct information, contact the management team through NightGod's established management channels. Do not post Discord IDs, sign-in details or other personal information in public channels."],"語言切換：網站使用內置的固定介面文字對照表切換繁體中文、簡體中文及英文。成員名稱、Discord ID、貢獻描述、建議內容、論壇訊息、投票標題及選項、退回原因與審批意見等自由文字會保留原文，不會為翻譯目的傳送至外部 AI 服務。":["語言切換：网站使用内置的固定界面文字对照表切换繁体中文、简体中文及英文。成员名称、Discord ID、贡献描述、建议内容、论坛消息、投票标题及选项、退回原因与审批意见等自由文本会保留原文，不会为翻译目的发送至外部 AI 服务。","Language settings use a built-in dictionary for fixed interface text in Traditional Chinese, Simplified Chinese and English. Member names, Discord IDs, contribution descriptions, suggestion content, forum messages, poll titles and options, return reasons and review comments remain unchanged and are not sent to external AI services for translation."],
  "本聲明描述工作人員後台目前的資料處理方式；如系統功能或資料處理安排有重大變更，管理團隊應同步更新本聲明並通知受影響人員。":["本声明描述工作人员后台目前的数据处理方式；如系统功能或数据处理安排有重大变更，管理团队应同步更新本声明并通知受影响人员。","This notice describes current data practices in the staff hub. If features or data-handling arrangements materially change, the management team should update this notice and inform affected users."],"返回工作人員後台":["返回工作人员后台","Back to Staff Hub"],"團隊任務":["团队任务","Team tasks"],"團隊行事曆":["团队日历","Team calendar"],"適用於夜神教工作人員後台。最後更新：2026 年 11 月 26 日":["适用于夜神教工作人员后台。最后更新：2026 年 11 月 26 日","Applies to the NightGod Staff Hub. Last updated: 26 November 2026"],"適用於夜神教工作人員後台。最後更新：2026 年 11 月 28 日":["适用于夜神教工作人员后台。最后更新：2026 年 11 月 28 日","Applies to the NightGod Staff Hub. Last updated: 28 November 2026"],"行事曆資料：項目名稱、內容、日期及時間、類別、地點、相關連結、建立者，以及工作人員提交的出席回覆。":["日历资料：项目名称、内容、日期及时间、类别、地点、相关链接、创建者，以及工作人员提交的出席回复。","Calendar information: event titles, descriptions, dates and times, categories, locations, links, creators and staff RSVP responses."],"按照職位設定管理權限，處理貢獻紀錄、團隊任務、行事曆、建議及投票。":["按照职位设定管理权限，处理贡献记录、团队任务、日历、建议及投票。","Role-based permissions are used to manage contribution records, team tasks, calendar events, suggestions and polls."],"語言切換：網站使用內置的固定介面文字對照表切換繁體中文、簡體中文及英文。成員名稱、Discord ID、貢獻描述、建議內容、論壇訊息、投票標題及選項、退回原因、審批意見及行事曆項目內容等自由文字會保留原文，不會為翻譯目的傳送至外部 AI 服務。":["语言切换：网站使用内置的固定界面文字对照表切换繁体中文、简体中文及英文。成员名称、Discord ID、贡献描述、建议内容、论坛消息、投票标题及选项、退回原因、审批意见及日历项目内容等自由文本会保留原文，不会为翻译目的发送至外部 AI 服务。","The site uses a built-in dictionary to switch fixed interface text between Traditional Chinese, Simplified Chinese and English. Member names, Discord IDs, contribution descriptions, suggestions, forum messages, poll titles and options, return reasons, review comments and calendar event content remain unchanged and are not sent to external AI services for translation."],"非啟用不代表所有歷史資料即時刪除。為維持貢獻紀錄、審核脈絡及系統安全，工作人員、貢獻、團隊任務、行事曆項目及出席回覆、投票、建議、論壇訊息及網站訪問／操作／審計日誌目前沒有統一的自動刪除期限；論壇訊息可由具備相應權限的管理員刪除。管理團隊會按管理及安全需要保存必要紀錄，並應定期檢視保存範圍及必要性。如需查詢、更正或提出刪除要求，請聯絡夜神教管理團隊，由管理團隊按實際需要及可行性處理。":["未启用不代表所有历史数据会即时删除。为维持贡献记录、审核脉络及系统安全，工作人员、贡献、团队任务、日历项目及出席回复、投票、建议、论坛消息及网站访问／操作／审计日志目前没有统一的自动删除期限；论坛消息可由具备相应权限的管理员删除。管理团队会按管理及安全需要保存必要记录，并应定期检视保存范围及必要性。如需查询、更正或提出删除要求，请联系夜神教管理团队，由管理团队按实际需要及可行性处理。","Deactivation does not immediately delete historical data. To preserve contribution records, review context and system security, there is currently no single automatic deletion period for staff records, contributions, team tasks, calendar events and RSVPs, polls, suggestions, forum messages, or website access, activity and audit logs. Forum messages may be deleted by appropriately authorized administrators. The management team retains necessary records for operational and security purposes and should periodically review their scope and necessity. Contact the NightGod management team to request access, correction or deletion; requests will be assessed based on operational needs and feasibility."],"原本位於程式碼倉庫的正式 D1 匯出工作流程已移除。目前本系統尚未配置獨立的私有異地備份儲存及自動化流程，因此不能聲稱正式資料正持續備份至 GitHub Actions Artifact，亦不應把程式碼倉庫視為具備持續異地備份能力。此安排不會刪除或修改正式 D1 資料。恢復自動備份前，管理團隊必須先配置獨立私有儲存、最小權限憑證、加密及保留政策，並完成隔離還原演練。":["原本位于代码仓库的正式 D1 导出工作流程已移除。目前本系统尚未配置独立的私有异地备份存储及自动化流程，因此不能声称正式数据正持续备份至 GitHub Actions Artifact，也不应把代码仓库视为具备持续异地备份能力。此安排不会删除或修改正式 D1 数据。恢复自动备份前，管理团队必须先配置独立私有存储、最小权限凭证、加密及保留政策，并完成隔离还原演练。","The production D1 export workflow formerly stored in the code repository has been removed. The system currently has no separately configured private off-site backup storage or automation. We therefore cannot claim that production data is continuously backed up to GitHub Actions Artifacts, and the code repository must not be treated as a continuous off-site backup. This arrangement does not delete or modify production D1 data. Before automated backups are restored, the management team must configure separate private storage, least-privilege credentials, encryption and retention policies, and complete an isolated restore exercise."]};
    Object.assign(translationPairs, {
      "個人工作":["个人工作","Personal workspace"],
      "工作總覽":["工作总览","Workspace overview"], "個人通知資料：通知類型、標題及內容、相關任務編號、事件發起者、建立時間及個人已讀狀態；通知只會送達指定工作人員本人。":["个人通知资料：通知类型、标题及内容、相关任务编号、事件发起者、创建时间及个人已读状态；通知只会发送给指定工作人员本人。","Personal notification data: notification type, title and body, related task ID, event actor, creation time and read status; notifications are delivered only to the intended staff member."], "在任務指派、任務進度變更、公告發布及行事曆活動建立時，向相關工作人員發送個人通知，並保存各收件人的已讀狀態。":["在任务创建及进度变更时，向任务负责人或创建者发送个人通知，并保存其已读状态。","Send personal notifications for task assignments and status changes, published announcements, and newly created calendar events; store each recipient read status."], "通知中心":["通知中心","Notifications"],
      "提供個人工作總覽，彙整登入者原本有權查看的個人待辦、未讀公告及未來兩週行事曆項目；不額外建立個人活動檔案或收集新的資料。":["提供个人工作总览，汇总登录者原本有权查看的个人待办、未读公告及未来两周日历项目；不会额外建立个人活动档案或收集新资料。","Provide a personal workspace overview of tasks, unread announcements and calendar items the signed-in member is already authorized to view. It does not create an additional activity profile or collect new data."]
    });
    const translations = Object.fromEntries(Object.entries(translationPairs).map(([key, value]) => [key, {"zh-Hans":value[0], en:value[1]}]));
  let locale = "zh-Hant";
  const translate = value => {
    const leading = value.match(/^\\s*/)?.[0] || "";
    const trailing = value.match(/\\s*$/)?.[0] || "";
    const core = value.slice(leading.length, value.length - trailing.length);
    if (!core) return value;
    const key = translations[core] ? core : Object.keys(translations).find(k => translations[k]["zh-Hans"] === core || translations[k].en === core);
    return key ? leading + (locale === "zh-Hant" ? key : translations[key][locale]) + trailing : value;
  };
  const translateDocument = () => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      if (node.parentElement?.closest("script,style,textarea,input")) continue;
      const next = translate(node.nodeValue);
      if (next !== node.nodeValue) node.nodeValue = next;
    }
    const title = document.querySelector("title");
    if (title) title.textContent = translate(title.textContent);
    document.documentElement.lang = locale;
    if (languagePicker()) languagePicker().value = locale;
  };
  const applyLocale = value => {
    locale = ["zh-Hant","zh-Hans","en"].includes(value) ? value : "zh-Hant";
    try { localStorage.setItem("ng-language", locale); } catch {}
    translateDocument();
    const heading = document.querySelector("h1");
    if (heading) heading.textContent = locale === "en" ? "Privacy Notice" : locale === "zh-Hans" ? "个人资料及隐私声明" : "個人資料及私隱聲明";
    applyTheme(root.dataset.theme || "dark");
  };
  const readTheme = () => {
    try {
      const value = localStorage.getItem("ng-theme");
      return value === "light" || value === "dark" ? value : "dark";
    } catch { return "dark"; }
  };
  const applyTheme = theme => {
    const safeTheme = theme === "light" ? "light" : "dark";
    root.dataset.theme = safeTheme;
    if (meta) meta.content = safeTheme === "light" ? "#f3f3f3" : "#090909";
    if (themePicker()) themePicker().value = safeTheme;
  };
  let savedLocale = "zh-Hant";
  try { savedLocale = localStorage.getItem("ng-language") || "zh-Hant"; } catch {}
  applyLocale(savedLocale);
  applyTheme(readTheme());
  loadAccountShell();
  document.addEventListener("change", event => {
    if (event.target?.id === "user-menu-language") applyLocale(event.target.value);
    if (event.target?.id === "user-menu-theme") {
      try { localStorage.setItem("ng-theme", event.target.value); } catch {}
      applyTheme(event.target.value);
    }
  });
  window.addEventListener("storage", event => {
    if (event.key === "ng-theme") applyTheme(readTheme());
    if (event.key === "ng-language") applyLocale(savedLocale = localStorage.getItem("ng-language") || "zh-Hant");
  });
})();
