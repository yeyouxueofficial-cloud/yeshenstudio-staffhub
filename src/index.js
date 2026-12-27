import {
  parseRoleIds,
  loadPermissions,
  hasPermission
} from "./permissions.js";
import { resolvePlatformSession } from "./platform/platform-session.js";
import { handlePlatformTenantRoutes } from "./platform/tenant-routes.js";
import { handleBotRegistrySnapshotRequest } from "./platform/bot-registry-snapshot.js";
import { fetchOAuthGuildMember } from "./platform/discord-membership.js";
import {
  acceptCommunityInvitation,
  acceptOrganizationInvitation,
  consumePlatformInvitationOAuthState,
  findPendingInvitationByState,
  findPendingInvitationByToken,
  savePlatformInvitationOAuthState,
  consumePlatformLoginOAuthState,
  createPlatformSessionForMember,
  savePlatformLoginOAuthState
} from "./platform/invitation-oauth.js";

const DISCORD_API = "https://discord.com/api/v10";
const nowISO = () => new Date().toISOString();

function getPlatformLoginRedirectUri(url, env) {
  const candidate = typeof env.PLATFORM_LOGIN_REDIRECT_URI === "string" &&
    env.PLATFORM_LOGIN_REDIRECT_URI.length > 0
    ? env.PLATFORM_LOGIN_REDIRECT_URI
    : `${url.origin}/auth/platform/login/callback`;
  try {
    const parsed = new URL(candidate);
    if (parsed.origin !== url.origin ||
        parsed.pathname !== "/auth/platform/login/callback" ||
        parsed.search || parsed.hash ||
        (parsed.protocol !== "https:" && parsed.hostname !== "localhost")) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function getPlatformInviteRedirectUri(url, env) {
  const candidate = typeof env.PLATFORM_INVITE_REDIRECT_URI === "string" &&
    env.PLATFORM_INVITE_REDIRECT_URI.length > 0
    ? env.PLATFORM_INVITE_REDIRECT_URI
    : `${url.origin}/auth/platform-invite/callback`;
  try {
    const parsed = new URL(candidate);
    if (parsed.origin !== url.origin ||
        parsed.pathname !== "/auth/platform-invite/callback" ||
        parsed.search || parsed.hash ||
        (parsed.protocol !== "https:" && parsed.hostname !== "localhost")) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}
const isValidDateOnly = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value + "T00:00:00Z")) && new Date(value + "T00:00:00Z").toISOString().slice(0,10) === value;

// 將已通過完整 Session 驗證的操作者附加到本次 Request，供外層 HTTP 日誌重用。
// WeakMap 不跨請求保存資料，也不參與任何授權判斷。
const requestActorIds = new WeakMap();

function scheduleBackgroundWrite(ctx, promise, label) {
  const task = Promise.resolve(promise).catch(error => {
    console.error(label + ":", error?.message || error);
  });
  if (ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(task);
    return null;
  }
  // Node 測試環境沒有 Worker execution context；等待寫入以保持測試可重現。
  return task;
}

const requestMetrics = new WeakMap();

function monotonicNow() {
  return typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

function measureD1(metrics, statementCount, operation) {
  metrics.d1Calls += 1;
  metrics.d1Statements += statementCount;
  const startedAt = monotonicNow();
  const finish = () => {
    metrics.d1Ms += Math.max(0, monotonicNow() - startedAt);
  };
  try {
    const result = operation();
    if (result && typeof result.then === "function") {
      metrics.d1Pending += 1;
      return result.finally(() => {
        finish();
        metrics.d1Pending -= 1;
      });
    }
    finish();
    return result;
  } catch (error) {
    finish();
    throw error;
  }
}

// 只量度本次請求的 D1 往返；不保存 SQL、使用者識別資料或額外寫入日誌。
function instrumentD1(database, metrics) {
  const nativeStatements = new WeakMap();
  const wrapStatement = statement => {
    const wrapped = {
      bind(...args) {
        return wrapStatement(statement.bind(...args));
      },
      first(...args) {
        return measureD1(metrics, 1, () => statement.first(...args));
      },
      all(...args) {
        return measureD1(metrics, 1, () => statement.all(...args));
      },
      run(...args) {
        return measureD1(metrics, 1, () => statement.run(...args));
      }
    };
    nativeStatements.set(wrapped, statement);
    return wrapped;
  };

  return {
    prepare(...args) {
      return wrapStatement(database.prepare(...args));
    },
    batch(statements) {
      const native = statements.map(statement => nativeStatements.get(statement) || statement);
      return measureD1(metrics, native.length, () => database.batch(native));
    }
  };
}

function withSecurityHeaders(response, request) {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  if (!headers.has("Referrer-Policy")) {
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  }
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  headers.set("Cross-Origin-Opener-Policy", "same-origin");
  headers.set("Cross-Origin-Resource-Policy", "same-origin");
  headers.set("X-Permitted-Cross-Domain-Policies", "none");
  headers.set("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; style-src-elem 'self'; img-src 'self' data: https://cdn.discordapp.com; connect-src 'self' https://discord.com; form-action 'self' https://discord.com; base-uri 'self'; object-src 'none'; frame-ancestors 'none'");
  if (new URL(request.url).protocol === "https:") headers.set("Strict-Transport-Security", "max-age=31536000");
  const metrics = requestMetrics.get(request);
  if (metrics) {
    const appMs = Math.max(0, monotonicNow() - metrics.startedAt).toFixed(1);
    const d1Ms = Math.max(0, metrics.d1Ms).toFixed(1);
    const pending = metrics.d1Pending ? `; ${metrics.d1Pending} pending` : "";
    headers.set("Server-Timing", `app;dur=${appMs}, d1;dur=${d1Ms};desc="${metrics.d1Calls} calls/${metrics.d1Statements} statements${pending}"`);
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers
    }
  });
}

function parseCookies(header = "") {
  const result = {};
  for (const part of header.split(";")) {
    const item = part.trim();
    if (!item) continue;
    const i = item.indexOf("=");
    if (i <= 0) continue;
    const name = item.slice(0, i);
    try {
      result[name] = decodeURIComponent(item.slice(i + 1));
    } catch {
      // Ignore malformed cookie.
    }
  }
  return result;
}

function cookie(name, value, maxAge, secure = true, sameSite = "Lax") {
  return `${name}=${encodeURIComponent(value)}; HttpOnly; SameSite=${sameSite}; Path=/; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}

async function sha256(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map(x => x.toString(16).padStart(2, "0"))
    .join("");
}

function roleMap(env) {
  try {
    return JSON.parse(env.ROLE_MAP_JSON || "{}");
  } catch {
    return {};
  }
}

async function discordFetch(url, token) {
  const response = await fetch(url, {
    headers: { Authorization: `Bot ${token}` }
  });

  if (!response.ok) {
    throw new Error(`Discord API returned ${response.status}`);
  }

  return response.json();
}

// 伺服器分析只供營運方使用；Discord 即時統計快取 5 分鐘，避免每次切頁都打 API。
let guildAnalyticsCache = { guildId: "", expiresAt: 0, data: null };
let guildAnalyticsInFlight = null;
async function getDiscordGuildAnalytics(env, force = false) {
  const guildId = String(env.DISCORD_GUILD_ID || "");
  if (!guildId || !env.DISCORD_BOT_TOKEN) throw new Error("Discord Bot 尚未設定");
  if (!force && guildAnalyticsCache.guildId === guildId && guildAnalyticsCache.expiresAt > Date.now() && guildAnalyticsCache.data) return guildAnalyticsCache.data;
  if (guildAnalyticsInFlight?.guildId === guildId) return guildAnalyticsInFlight.promise;
  const promise = (async () => {
    const request = async path => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      try {
        const response = await fetch(`${DISCORD_API}${path}`, { headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}` }, signal: controller.signal });
        if (!response.ok) throw new Error(`Discord API returned ${response.status}`);
        return response.json();
      } finally { clearTimeout(timeout); }
    };
    const optional = path => request(path).catch(() => null);
    const [guild, roles, channels, emojis, stickers] = await Promise.all([
      request(`/guilds/${guildId}?with_counts=true`),
      request(`/guilds/${guildId}/roles`),
      request(`/guilds/${guildId}/channels`),
      optional(`/guilds/${guildId}/emojis`),
      optional(`/guilds/${guildId}/stickers`)
    ]);
    if (!guild || typeof guild.id !== "string" || !Array.isArray(roles) || !Array.isArray(channels)) throw new Error("Discord returned invalid guild analytics data");
    const channelTypes = [["text",0],["voice",2],["category",4],["announcement",5],["stage",13],["forum",15],["media",16]];
    const channelCounts = Object.fromEntries(channelTypes.map(([key]) => [key,0]));
    for (const channel of channels) { const entry = channelTypes.find(([,type]) => type === Number(channel?.type)); if (entry) channelCounts[entry[0]]++; }
    const mapping = roleMap(env);
    const configuredRoles = roles.filter(role => role && typeof role.id === "string" && mapping[role.id]).map(role => ({
      id: role.id, name: String(role.name || mapping[role.id].title || "工作人員").slice(0,80),
      color: Number(role.color || 0), position: Number(role.position || 0), managed: !!role.managed
    })).sort((a,b) => b.position-a.position);
    const staffRows = await env.DB.prepare("SELECT role_ids_json FROM staff WHERE status='active'").all();
    const staffRoleCounts = Object.fromEntries(configuredRoles.map(role => [role.id,0]));
    let staffWithMappedRole = 0;
    for (const row of staffRows.results || []) {
      let ids=[]; try { ids=JSON.parse(row.role_ids_json || "[]"); } catch {}
      if (!Array.isArray(ids)) continue;
      const matched = new Set(ids.filter(id => Object.prototype.hasOwnProperty.call(staffRoleCounts,id)));
      if (matched.size) staffWithMappedRole++;
      for (const id of matched) staffRoleCounts[id]++;
    }
    const data = {
      guild: { id:guild.id, name:String(guild.name || "Discord Server").slice(0,100),
        description:typeof guild.description === "string" ? guild.description.slice(0,1000) : null,
        approximateMemberCount:Number.isFinite(Number(guild.approximate_member_count)) ? Number(guild.approximate_member_count) : null,
        approximatePresenceCount:Number.isFinite(Number(guild.approximate_presence_count)) ? Number(guild.approximate_presence_count) : null,
        boostCount:Number(guild.premium_subscription_count || 0), boostTier:Number(guild.premium_tier || 0),
        verificationLevel:Number(guild.verification_level || 0), preferredLocale:String(guild.preferred_locale || ""),
        maxMembers:Number.isFinite(Number(guild.max_members)) ? Number(guild.max_members) : null,
        features:Array.isArray(guild.features) ? [...guild.features].sort() : [] },
      counts: { roles:Math.max(0,roles.length-1), channels:channels.length, emojis:Array.isArray(emojis)?emojis.length:null,
        stickers:Array.isArray(stickers)?stickers.length:null, ...channelCounts, activeStaff:(staffRows.results||[]).length, staffWithMappedRole },
      staffRoles:configuredRoles.map(role => ({id:role.id,name:role.name,color:role.color,position:role.position,managed:role.managed,staffCount:staffRoleCounts[role.id]||0})),
      fetchedAt:new Date().toISOString()
    };
    const snapshotDate = new Date(Date.now()+8*60*60*1000).toISOString().slice(0,10);
    try {
      await env.DB.prepare(`INSERT OR IGNORE INTO guild_analytics_snapshots
        (snapshot_date,member_count,online_count,boost_count,boost_tier,staff_count,role_count,channel_count,channel_counts_json,recorded_at)
        VALUES (?,?,?,?,?,?,?,?,?,?)`)
        .bind(snapshotDate,data.guild.approximateMemberCount,data.guild.approximatePresenceCount,data.guild.boostCount,data.guild.boostTier,
          data.counts.activeStaff,data.counts.roles,data.counts.channels,JSON.stringify(channelCounts),data.fetchedAt).run();
      const cutoff = new Date(Date.now()+8*60*60*1000-90*24*60*60*1000).toISOString().slice(0,10);
      await env.DB.prepare("DELETE FROM guild_analytics_snapshots WHERE snapshot_date < ?").bind(cutoff).run();
      const history = await env.DB.prepare("SELECT snapshot_date,member_count,online_count,boost_count,boost_tier,staff_count,role_count,channel_count,channel_counts_json FROM guild_analytics_snapshots ORDER BY snapshot_date DESC LIMIT 90").all();
      data.history=(history.results||[]).reverse().map(row=>{let byType={};try{byType=JSON.parse(row.channel_counts_json||"{}")}catch{}return {date:row.snapshot_date,members:row.member_count,online:row.online_count,boosts:row.boost_count,boostTier:row.boost_tier,staff:row.staff_count,roles:row.role_count,channels:row.channel_count,channelsByType:byType};});
    } catch(error) { console.warn("Guild analytics snapshot unavailable:",error?.message||error); data.history=[]; }
    guildAnalyticsCache={guildId,expiresAt:Date.now()+5*60*1000,data}; return data;
  })();
  guildAnalyticsInFlight={guildId,promise};
  try{return await promise;}finally{if(guildAnalyticsInFlight?.guildId===guildId)guildAnalyticsInFlight=null;}
}
// Discord 伺服器圖示使用 Cloudflare Cache API 及 Worker 記憶體雙層快取。
// 正常訪問不會每次呼叫 Discord；快取約每 12 小時重新核對一次圖示 hash。
let discordGuildIconCache = { guildId: "", expiresAt: 0, iconHash: null, url: null, checkedAt: 0 };
let discordGuildIconInFlight = null;
async function getDiscordGuildIconInfo(env) {
  const guildId = String(env.DISCORD_GUILD_ID || "");
  if (!guildId || !env.DISCORD_BOT_TOKEN) return { iconHash: null, url: null, checkedAt: Date.now() };
  if (discordGuildIconCache.guildId === guildId && discordGuildIconCache.expiresAt > Date.now()) {
    return { iconHash: discordGuildIconCache.iconHash, url: discordGuildIconCache.url, checkedAt: discordGuildIconCache.checkedAt };
  }
  if (discordGuildIconInFlight?.guildId === guildId) return discordGuildIconInFlight.promise;
  const promise = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1800);
    try {
      const response = await fetch(`${DISCORD_API}/guilds/${guildId}?with_counts=false`, {
        headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}` },
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`Discord API returned ${response.status}`);
      const guild = await response.json();
      const iconHash = typeof guild?.icon === "string" ? guild.icon : null;
      const extension = iconHash?.startsWith("a_") ? "gif" : "png";
      const info = {
        iconHash,
        url: iconHash ? `https://cdn.discordapp.com/icons/${guildId}/${iconHash}.${extension}?size=128` : null,
        checkedAt: Date.now()
      };
      discordGuildIconCache = { guildId, expiresAt: Date.now() + 12 * 60 * 60 * 1000, ...info };
      return info;
    } catch {
      if (discordGuildIconCache.guildId === guildId && discordGuildIconCache.url) {
        return { iconHash: discordGuildIconCache.iconHash, url: discordGuildIconCache.url, checkedAt: discordGuildIconCache.checkedAt };
      }
      return { iconHash: null, url: null, checkedAt: Date.now() };
    } finally {
      clearTimeout(timeout);
      if (discordGuildIconInFlight?.guildId === guildId) discordGuildIconInFlight = null;
    }
  })();
  discordGuildIconInFlight = { guildId, promise };
  return promise;
}

// Discord 身分組顏色快取：只公開 ROLE_MAP_JSON 中已配置的工作人員身分組。
let discordRoleMetadataCache = { guildId: "", expiresAt: 0, roles: null };
let discordRoleMetadataInFlight = null;
function getCachedDiscordRoleMetadata(env) {
  const mapping = roleMap(env);
  const fallback = Object.entries(mapping).map(([id, role]) => ({
    id, title: String(role.title || "工作人員").slice(0, 80),
    rank: Number(role.rank || 0), color: null
  })).sort((a, b) => b.rank - a.rank);
  const guildId = String(env.DISCORD_GUILD_ID || "");
  return discordRoleMetadataCache.guildId === guildId && Array.isArray(discordRoleMetadataCache.roles)
    ? discordRoleMetadataCache.roles : fallback;
}
async function getDiscordRoleMetadata(env) {
  const mapping = roleMap(env);
  const fallback = Object.entries(mapping).map(([id, role]) => ({
    id, title: String(role.title || "工作人員").slice(0, 80),
    rank: Number(role.rank || 0), color: null
  })).sort((a, b) => b.rank - a.rank);

  const guildId = String(env.DISCORD_GUILD_ID || "");
  if (!env.DISCORD_BOT_TOKEN || !guildId) return fallback;
  if (discordRoleMetadataCache.guildId === guildId &&
      discordRoleMetadataCache.expiresAt > Date.now() &&
      Array.isArray(discordRoleMetadataCache.roles)) {
    return discordRoleMetadataCache.roles;
  }
  if (discordRoleMetadataInFlight?.guildId === guildId) {
    return discordRoleMetadataInFlight.promise;
  }

  const promise = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1500);
    try {
      const response = await fetch(`${DISCORD_API}/guilds/${guildId}/roles`, {
        headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}` },
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`Discord API returned ${response.status}`);
      const discordRoles = await response.json();
      if (!Array.isArray(discordRoles)) throw new Error("Invalid Discord role response");
      const byId = new Map(discordRoles
        .filter(role => role && typeof role.id === "string")
        .map(role => [role.id, role]));
      const roles = fallback.map(role => {
        const discordRole = byId.get(role.id);
        const color = Number(discordRole?.color || 0);
        return {
          ...role,
          color: Number.isInteger(color) && color > 0 && color <= 0xFFFFFF
            ? "#" + color.toString(16).padStart(6, "0")
            : null
        };
      });
      discordRoleMetadataCache = { guildId, expiresAt: Date.now() + 5 * 60 * 1000, roles };
      return roles;
    } catch {
      // 外部 Discord API 緩慢或暫時不可用時，快速使用已配置的中性色資料。
      discordRoleMetadataCache = { guildId, expiresAt: Date.now() + 15 * 1000, roles: fallback };
      return fallback;
    } finally {
      clearTimeout(timeout);
      if (discordRoleMetadataInFlight?.guildId === guildId) discordRoleMetadataInFlight = null;
    }
  })();
  discordRoleMetadataInFlight = { guildId, promise };
  return promise;
}
async function refreshSessionRoles(env, actor) {
  const checkedAt = Math.floor(Date.now() / 1000);
  // 以毫秒標記每次核實，讓並行請求及全伺服器同步可以精確使舊回應失效。
  const refreshClaim = Date.now();

  const claim = await env.DB.prepare(`
    UPDATE staff SET roles_checked_at=?
    WHERE discord_id=? AND status='active'
      AND (
        (COALESCE(roles_checked_at,0)<100000000000 AND COALESCE(roles_checked_at,0)<=?)
        OR (roles_checked_at>=100000000000 AND roles_checked_at<=?)
      )
  `).bind(refreshClaim, actor.discord_id, checkedAt - 300, refreshClaim - 300000).run();
  if (Number(claim.meta?.changes || 0) !== 1) return { status: "busy" };

  const response = await fetch(
    "https://discord.com/api/v10/guilds/" +
    env.DISCORD_GUILD_ID +
    "/members/" + actor.discord_id,
    {
      headers: {
        Authorization: "Bot " + env.DISCORD_BOT_TOKEN
      },
      // Discord 暫時無回應時不可無限佔住登入後 API 請求；超時會走既有
      // 15 分鐘最近成功核實的安全回退，真正失去角色仍會被拒絕。
      signal: AbortSignal.timeout(8000)
    }
  );

  if (response.status === 404) {
    let errorData = {};

    try {
      errorData = await response.json();
    } catch {}

    // Discord 10007 = Unknown Member
    if (String(errorData.code) === "10007") {
      // 身分組已確認失效：停用帳戶及撤銷全部 Session 必須同一交易完成。
      await runAtomic(env, [
        env.DB.prepare(
          "UPDATE staff SET status='inactive', roles_verified_at=0 WHERE discord_id=? AND status='active' AND roles_checked_at=?"
        ).bind(actor.discord_id, refreshClaim),
        env.DB.prepare(`
          DELETE FROM sessions WHERE discord_id=?
            AND EXISTS (SELECT 1 FROM staff WHERE discord_id=? AND status='inactive' AND roles_checked_at=?)
        `).bind(actor.discord_id, actor.discord_id, refreshClaim)
      ]);

      return null;
    }

    // 其他 404 可能是伺服器設定錯誤，不能撤銷使用者權限
    throw new Error(
      "Discord returned an unexpected 404: " + errorData.code
    );
  }

  if (!response.ok) {
    throw new Error("Discord role refresh failed: " + response.status);
  }

  let member;

  try {
    member = await response.json();
  } catch {
    throw new Error("Discord returned invalid member JSON");
  }

  if (
    !member ||
    typeof member !== "object" ||
    !Array.isArray(member.roles) ||
    !member.roles.every(
      id => typeof id === "string" && /^\d{17,20}$/.test(id)
    )
  ) {
    throw new Error("Discord returned an invalid member roles list");
  }

  const roleIds = member.roles;
  const mapping = roleMap(env);

  const matched = roleIds
    .map(id => ({ id, cfg: mapping[id] }))
    .filter(item => item.cfg);

  if (matched.length === 0) {
    // 成員仍在伺服器但已沒有工作人員身分組，同樣原子停用並撤銷所有 Session。
    await runAtomic(env, [
      env.DB.prepare(
        "UPDATE staff SET status='inactive', roles_verified_at=0 WHERE discord_id=? AND status='active' AND roles_checked_at=?"
      ).bind(actor.discord_id, refreshClaim),
      env.DB.prepare(`
        DELETE FROM sessions WHERE discord_id=?
          AND EXISTS (SELECT 1 FROM staff WHERE discord_id=? AND status='inactive' AND roles_checked_at=?)
      `).bind(actor.discord_id, actor.discord_id, refreshClaim)
    ]);

    return null;
  }

  matched.sort(
    (a, b) => (b.cfg.rank || 0) - (a.cfg.rank || 0)
  );

  const chosen = matched[0];

  const updated = await env.DB.prepare(`
    UPDATE staff SET role_ids_json=?, role_title=?, rank=?, can_manage=?,
      nickname=?, status='active', roles_verified_at=?
    WHERE discord_id=? AND status='active' AND roles_checked_at=?
  `).bind(
    JSON.stringify(roleIds),
    chosen.cfg.title,
    chosen.cfg.rank || 0,
    chosen.cfg.canManage ? 1 : 0,
    member.nick || null,
    Math.floor(Date.now() / 1000),
    actor.discord_id,
    refreshClaim
  ).run();
  if (Number(updated.meta?.changes || 0) !== 1) return { status: "superseded" };

  return await env.DB.prepare(
    "SELECT * FROM staff WHERE discord_id=? AND status='active'"
  ).bind(actor.discord_id).first();
}

async function syncDiscordStaffPage(env) {
  if (!env.DISCORD_BOT_TOKEN || !env.DISCORD_GUILD_ID) {
    throw new Error("缺少 Discord Bot 設定");
  }

  const now = () => Math.floor(Date.now() / 1000);
  const token = crypto.randomUUID();
  const claimedAt = now();
  const leaseSeconds = 300;
  await env.DB.prepare(
    "INSERT OR IGNORE INTO staff_sync_state (id,status) VALUES ('guild','idle')"
  ).run();

  const claim = await env.DB.prepare(`
    UPDATE staff_sync_state
    SET lease_token=?, lease_expires_at=?, status='running',
        cursor=CASE WHEN status='idle' THEN NULL ELSE cursor END,
        run_started_at=CASE WHEN status='idle' OR run_started_at IS NULL THEN ? ELSE run_started_at END,
        members_processed=CASE WHEN status='idle' THEN 0 ELSE members_processed END,
        last_error=NULL
    WHERE id='guild'
      AND (lease_token IS NULL OR lease_expires_at IS NULL OR lease_expires_at<=?)
  `).bind(token, claimedAt + leaseSeconds, claimedAt, claimedAt).run();
  if (Number(claim.meta?.changes || 0) !== 1) {
    const current = await env.DB.prepare(
      "SELECT lease_expires_at FROM staff_sync_state WHERE id='guild'"
    ).first();
    return { status: "busy", retryAfterSeconds: Math.max(1, Number(current?.lease_expires_at || claimedAt + 30) - claimedAt) };
  }

  try {
    const state = await env.DB.prepare(
      "SELECT * FROM staff_sync_state WHERE id='guild' AND lease_token=?"
    ).bind(token).first();
    if (!state) return { status: "lease_lost" };

    const endpoint = new URL(`${DISCORD_API}/guilds/${env.DISCORD_GUILD_ID}/members`);
    endpoint.searchParams.set("limit", "1000");
    if (state.cursor) endpoint.searchParams.set("after", state.cursor);

    const response = await fetch(endpoint.toString(), {
      headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}` }
    });
    if (!response.ok) throw new Error(`Discord member sync failed: ${response.status}`);
    const members = await response.json();
    if (!Array.isArray(members)) throw new Error("Discord 成員資料格式不正確");

    const mapping = roleMap(env);
    const configuredRoleIds = new Set(Object.keys(mapping).filter(id => /^\d{17,20}$/.test(id)));
    const seenAt = now();
    let processed = 0;

    // 租約不必逐位 Discord 成員續期：每 100 位續期一次，並在頁首先確認租約仍有效。
    // 這避免把「整個伺服器的普通成員數」直接轉化成 D1 寫入量。
    for (let memberIndex = 0; memberIndex < members.length; memberIndex++) {
      const member = members[memberIndex];
      if (memberIndex % 100 === 0) {
        const renewedAt = now();
        const renewed = await env.DB.prepare(`
          UPDATE staff_sync_state SET lease_expires_at=?
          WHERE id='guild' AND lease_token=? AND lease_expires_at>?
        `).bind(renewedAt + leaseSeconds, token, renewedAt).run();
        if (Number(renewed.meta?.changes || 0) !== 1) return { status: "lease_lost" };
      }

      if (!member || !member.user || typeof member.user.id !== "string") continue;
      const roleIds = Array.isArray(member.roles) ? member.roles : [];
      const matched = roleIds
        .filter(id => configuredRoleIds.has(id) && mapping[id])
        .map(id => ({ id, cfg: mapping[id] }))
        .sort((a, b) => Number(b.cfg.rank || 0) - Number(a.cfg.rank || 0));
      if (!matched.length) continue;

      const user = member.user;
      const chosen = matched[0];
      const avatarUrl = user.avatar
        ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${String(user.avatar).startsWith("a_") ? "gif" : "png"}`
        : null;
      const username = String(user.username || "unknown").slice(0, 80);
      const globalName = user.global_name ? String(user.global_name).slice(0, 100) : null;
      const nickname = member.nick ? String(member.nick).slice(0, 100) : null;
      const timestamp = nowISO();

      const upsert = await env.DB.prepare(`
        INSERT INTO staff (
          discord_id, username, global_name, avatar, nickname, role_ids_json,
          role_title, rank, can_manage, status, first_seen_at, last_seen_at, sync_seen_at, roles_verified_at, roles_checked_at
        )
        SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?
        WHERE EXISTS (
          SELECT 1 FROM staff_sync_state
          WHERE id='guild' AND lease_token=? AND lease_expires_at>?
        )
        ON CONFLICT(discord_id) DO UPDATE SET
          username=excluded.username, global_name=excluded.global_name,
          avatar=excluded.avatar, nickname=excluded.nickname,
          role_ids_json=excluded.role_ids_json, role_title=excluded.role_title,
          rank=excluded.rank, can_manage=excluded.can_manage, status='active',
          last_seen_at=excluded.last_seen_at, sync_seen_at=excluded.sync_seen_at,
          roles_verified_at=excluded.roles_verified_at,
          roles_checked_at=excluded.roles_checked_at
      `).bind(
        user.id, username, globalName, avatarUrl, nickname, JSON.stringify(roleIds),
        chosen.cfg.title, Number(chosen.cfg.rank || 0), chosen.cfg.canManage ? 1 : 0,
        timestamp, timestamp, seenAt, seenAt, Date.now(), token, now()
      ).run();
      if (Number(upsert.meta?.changes || 0) !== 1) return { status: "lease_lost" };
      processed++;
    }

    const totalProcessed = Number(state.members_processed || 0) + members.length;
    const hasMore = members.length === 1000;
    const nextCursor = hasMore ? members[members.length - 1]?.user?.id || null : null;
    const checkpointAt = now();
    if (hasMore && nextCursor) {
      const checkpoint = await env.DB.prepare(`
        UPDATE staff_sync_state
        SET cursor=?, members_processed=?, status='running',
            lease_token=NULL, lease_expires_at=NULL
        WHERE id='guild' AND lease_token=? AND lease_expires_at>?
      `).bind(nextCursor, totalProcessed, token, checkpointAt).run();
      if (Number(checkpoint.meta?.changes || 0) !== 1) return { status: "lease_lost" };
      return { status: "running", processed: members.length, staffMatched: processed, membersProcessed: totalProcessed };
    }

    const startedAt = Number(state.run_started_at || seenAt);
    const completed = await runAtomic(env, [
      env.DB.prepare(`
        UPDATE staff SET status='inactive'
        WHERE status='active' AND sync_seen_at < ?
          AND EXISTS (SELECT 1 FROM staff_sync_state WHERE id='guild' AND lease_token=? AND lease_expires_at>=substr(?,1,10))
      `).bind(startedAt, token, checkpointAt),
      env.DB.prepare(`
        DELETE FROM sessions
        WHERE discord_id IN (SELECT discord_id FROM staff WHERE status='inactive')
          AND EXISTS (SELECT 1 FROM staff_sync_state WHERE id='guild' AND lease_token=? AND lease_expires_at>=substr(?,1,10))
      `).bind(token, checkpointAt),
      env.DB.prepare(`
        UPDATE staff_sync_state
        SET cursor=NULL, run_started_at=NULL, last_sync_at=?, status='idle',
            members_processed=?, lease_token=NULL, lease_expires_at=NULL, last_error=NULL
        WHERE id='guild' AND lease_token=? AND lease_expires_at>?
      `).bind(seenAt, totalProcessed, token, checkpointAt)
    ]);
    if (Number(completed?.[2]?.meta?.changes || 0) !== 1) return { status: "lease_lost" };
    return { status: "completed", processed: members.length, staffMatched: processed, membersProcessed: totalProcessed, lastSyncAt: seenAt };
  } catch (error) {
    const failedAt = now();
    await env.DB.prepare(`
      UPDATE staff_sync_state
      SET lease_token=NULL, lease_expires_at=NULL, last_error=?
      WHERE id='guild' AND lease_token=?
    `).bind(String(error?.message || "同步失敗").slice(0, 300), token).run();
    throw error;
  }
}

async function getSession(request, env) {
  const token = parseCookies(
    request.headers.get("Cookie") || ""
  ).ng_session;

  if (!token) return null;

  const hash = await sha256(token);

  // 一次查詢同時取得 Session 及有效工作人員資料，避免每次 API 請求
  // 先查 sessions、再查 staff 的額外 D1 往返。
  const row = await env.DB.prepare(`
    SELECT
      s.discord_id AS session_discord_id,
      s.expires_at AS session_expires_at,
      s.last_seen_at AS session_last_seen_at,
      st.*,
      COALESCE((
        SELECT json_group_array(permission)
        FROM (
          SELECT DISTINCT rp.permission AS permission
          FROM role_permissions rp
          WHERE rp.granted = 1
            AND rp.role_id IN (
              SELECT CAST(value AS TEXT)
              FROM json_each(
                CASE
                  WHEN json_valid(st.role_ids_json) THEN
                    CASE WHEN json_type(st.role_ids_json) = 'array' THEN st.role_ids_json ELSE '[]' END
                  ELSE '[]'
                END
              )
            )
        )
      ), '[]') AS effective_permissions_json
    FROM sessions s
    LEFT JOIN staff st
      ON st.discord_id=s.discord_id AND st.status='active'
    WHERE s.token_hash=?
  `).bind(hash).first();

  if (!row) return null;

  const now = Math.floor(Date.now() / 1000);
  const idleExpired = now - Number(row.session_last_seen_at || 0) > 30 * 60;
  const absoluteExpired = Number(row.session_expires_at) <= now;

  if (idleExpired || absoluteExpired) {
    // D1 免費方案寫入額度被封鎖時，撤銷清理也可能失敗；不得讓清理錯誤
    // 擴大成整個已登入 API 的 500。Session 仍按原規則視為失效。
    try {
      await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(hash).run();
    } catch (error) {
      console.warn("Expired session cleanup temporarily failed:", error?.message || error);
    }
    return null;
  }

  // LEFT JOIN 沒有有效工作人員資料，代表帳號已停用或不在名冊。
  if (!row.discord_id) return null;

  // 每五分鐘最多更新一次；閒置期限仍維持 30 分鐘，減少高頻瀏覽造成的 Session 寫入。
  if (now - Number(row.session_last_seen_at || 0) >= 300) {
    try {
      await env.DB.prepare(
        "UPDATE sessions SET last_seen_at=? WHERE token_hash=? AND expires_at>?"
      ).bind(now, hash, now).run();
    } catch (error) {
      // Session 心跳是輔助性寫入，不應令唯讀 API、頁面資料及導航全部 500。
      // 原有 30 分鐘閒置期限與 12 小時絕對期限仍然有效；寫入恢復後會補更新。
      console.warn("Session heartbeat write temporarily failed:", error?.message || error);
    }
  }

  let actor = row;
  const rawLastChecked = Number(actor.roles_checked_at || 0);
  const lastChecked = rawLastChecked >= 100000000000
    ? Math.floor(rawLastChecked / 1000)
    : rawLastChecked;

  if (now - lastChecked >= 300) {
    try {
      const refreshed = await refreshSessionRoles(env, actor);

      if (!refreshed) return null;

      if (refreshed.status === "busy") {
        // 只有另一個刷新請求正在處理、而最新角色快照仍與本次讀取一致時，
        // 才可暫時沿用最近一次成功核實的身分；避免覆蓋已完成的新同步結果。
        const latest = await env.DB.prepare(`
          SELECT status, role_ids_json, role_title, rank, can_manage,
                 roles_verified_at, roles_checked_at
          FROM staff WHERE discord_id=?
        `).bind(actor.discord_id).first();
        const checked = Number(latest?.roles_checked_at || 0);
        const refreshing = checked >= 100000000000 &&
          checked <= Date.now() && checked > Date.now() - 300000;
        const sameVerifiedSnapshot = latest?.status === "active" &&
          latest.role_ids_json === actor.role_ids_json &&
          latest.role_title === actor.role_title &&
          Number(latest.rank) === Number(actor.rank) &&
          Number(latest.can_manage) === Number(actor.can_manage) &&
          Number(latest.roles_verified_at || 0) === Number(actor.roles_verified_at || 0);
        if (!refreshing || !sameVerifiedSnapshot) return null;
      } else if (refreshed.status === "superseded") {
        // 較新的同步已更新核實標記；拒絕使用舊 Discord 回應及舊角色快照。
        return null;
      } else {
        actor = refreshed;
      }
    } catch (error) {
      console.warn(
        "Discord role refresh temporarily failed:",
        error.message
      );
    }
  }

  // Discord 核實失敗時，只容許最多 15 分鐘沿用上次成功核實的身分組。
  // roles_checked_at 是嘗試時間；roles_verified_at 才代表成功核實時間。
  const lastVerified = Number(actor.roles_verified_at || 0);
  if (!lastVerified || now - lastVerified > 15 * 60) return null;

  // Discord 核實期間可能有營運方撤銷登入；回傳 actor 前再次確認此 token 仍有效。
  const verifiedAt = Math.floor(Date.now() / 1000);
  const stillActiveSession = await env.DB.prepare(`
    SELECT 1 AS active
    FROM sessions
    WHERE token_hash=? AND expires_at>? AND last_seen_at>=?
  `).bind(hash, verifiedAt, verifiedAt - 30 * 60).first();
  if (!stillActiveSession) return null;

  requestActorIds.set(request, actor.discord_id);
  return actor;
}

async function getPlatformSession(request, env) {
  const token = parseCookies(request.headers.get("Cookie") || "").ng_session;
  if (!token) return null;
  const tokenHash = await sha256(token);
  const session = await resolvePlatformSession(env.DB, { tokenHash });
  if (!session) return null;

  const now = Math.floor(Date.now() / 1000);
  if (now - session.lastSeenAt >= 300) {
    try {
      await env.DB.prepare(
        "UPDATE sessions SET last_seen_at=? WHERE token_hash=? AND expires_at>?"
      ).bind(now, tokenHash, now).run();
    } catch (error) {
      console.warn("Platform session heartbeat write failed:", error?.message || error);
    }
  }
  return session;
}

// 只供 HTTP 活動日誌標記操作者；不執行 Discord 核實，也不參與任何授權決策。
async function getSessionActorIdForLogging(request, env) {
  const token = parseCookies(request.headers.get("Cookie") || "").ng_session;
  if (!token) return null;
  const hash = await sha256(token);
  const timestamp = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(`
    SELECT s.discord_id
    FROM sessions s
    JOIN staff st ON st.discord_id=s.discord_id AND st.status='active'
    WHERE s.token_hash=? AND s.expires_at>? AND s.last_seen_at>=?
  `).bind(hash, timestamp, timestamp - 30 * 60).first();
  return row?.discord_id || null;
}

async function getActorPermissions(env, actor) {
  // 一般請求的權限集合已由 getSession 同一條 D1 查詢讀取，
  // 避免每個 API 請求再額外往返 D1 一次。
  // Discord 身分組刷新後回傳的是新 staff row，沒有此欄位，故安全地重新查詢。
  if (typeof actor?.effective_permissions_json === "string") {
    try {
      const values = JSON.parse(actor.effective_permissions_json);
      if (Array.isArray(values)) {
        return new Set(values.filter(value => typeof value === "string"));
      }
    } catch {
      // 格式異常時回退到原本的權限查詢；絕不因解析失敗而授予權限。
    }
  }
  const roleIds = parseRoleIds(actor);
  return loadPermissions(env.DB, roleIds);
}

function publicStaff(row) {
  return {
    discordId: row.discord_id,
    username: row.username,
    globalName: row.global_name,
    avatar: row.avatar,
    nickname: row.nickname,
    roleTitle: row.role_title,
    rank: row.rank,
    roleIds: (() => { try { const ids = JSON.parse(row.role_ids_json || "[]"); return Array.isArray(ids) ? ids.filter(id => typeof id === "string") : []; } catch { return []; } })(),
    canManage: !!row.can_manage,
    status: row.status,
    firstSeenAt: row.first_seen_at,
    lastSeenAt: row.last_seen_at,
    contributionTotal: Number(row.contribution_total || 0),
    presenceStatus: row.presence_status || "offline",
    presenceUpdatedAt: row.presence_updated_at || null
  };
}

function auditStatement(env, actor, action, target, details = "") {
  return env.DB.prepare(`
    INSERT INTO audit_logs(
      actor_discord_id,
      action,
      target_discord_id,
      details,
      created_at
    ) VALUES(?,?,?,?,?)
  `).bind(actor, action, target || null, details, nowISO());
}

async function audit(env, actor, action, target, details = "") {
  await auditStatement(env, actor, action, target, details).run();
}

async function runAtomic(env, statements) {
  if (typeof env.DB.batch !== "function") {
    throw new Error("資料庫不支援原子批次操作，已停止寫入");
  }
  return env.DB.batch(statements);
}

async function handle(request, env, ctx) {
  const url = new URL(request.url);
  const secure = url.protocol === "https:";

async function exceedsRequestBodyLimit(request, limitBytes) {
  const declaredLength = Number(request.headers.get("Content-Length"));
  if (Number.isFinite(declaredLength) && declaredLength > limitBytes) return true;
  const body = request.clone().body;
  if (!body) return false;
  const reader = body.getReader();
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return false;
      total += value.byteLength;
      if (total > limitBytes) {
        void reader.cancel().catch(() => {});
        return true;
      }
    }
  } finally {
    reader.releaseLock();
  }
}

  // CSRF 防護：寫入請求必須同時通過 Origin 及 Fetch Metadata 檢查。
  const origin = request.headers.get("Origin");
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  const isWriteMethod = ["POST", "PUT", "PATCH", "DELETE"].includes(request.method);
  if (
    isWriteMethod &&
    (url.pathname === "/auth/logout" || url.pathname.startsWith("/api/")) &&
    (origin !== url.origin || fetchSite === "cross-site")
  ) {
    return json({ error: "請求來源驗證失敗，請重新整理頁面後再試。" }, 403);
  }
  if (isWriteMethod && url.pathname.startsWith("/api/") &&
      await exceedsRequestBodyLimit(request, 64 * 1024)) {
    return json({ error: "提交資料超過 64 KB 限制。" }, 413);
  }

  const botRegistrySnapshot = await handleBotRegistrySnapshotRequest(request, env);
  if (botRegistrySnapshot) return botRegistrySnapshot;

  // 新平台租戶路由獨立於舊版 staff 全域主鍵；預設關閉，完成資料遷移後才可啟用。
  if (url.pathname.startsWith("/api/platform/")) {
    if (env.PLATFORM_TENANCY_ENABLED !== "true") {
      return json({ error: "平台多租戶功能尚未啟用。" }, 404);
    }
    const session = await getPlatformSession(request, env);
    if (!session) return json({ error: "請先登入。" }, 401);
    requestActorIds.set(request, session.actorId);

    if (request.method === "GET" && env.API_READ_RATE_LIMITER) {
      const limit = await env.API_READ_RATE_LIMITER.limit({ key: "platform:" + session.actorId });
      if (!limit.success) return json({ error: "讀取請求過於頻繁，請稍後再試。" }, 429, { "retry-after": "60" });
    }
    if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method) && env.WRITE_RATE_LIMITER) {
      const limit = await env.WRITE_RATE_LIMITER.limit({ key: "platform:" + session.actorId });
      if (!limit.success) return json({ error: "短時間內操作次數過多，請稍後再試。" }, 429, { "retry-after": "60" });
    }
    return handlePlatformTenantRoutes(request, env, session, secure);
  }

  // SPA 內部頁面訪問追蹤；只接受固定頁面代碼，避免任意寫入路徑。
  if (url.pathname === "/track/visit" && request.method === "POST") {
    if (origin !== url.origin || fetchSite === "cross-site") return json({ error: "請求來源驗證失敗。" }, 403);
    // 此匿名追蹤端點只需要一個短頁面代碼；限制在 4 KB，避免未登入請求消耗過多解析資源。
    if (await exceedsRequestBodyLimit(request, 4 * 1024)) {
      return json({ error: "頁面訪問記錄請求超過 4 KB 限制。" }, 413);
    }
    let data;
    try { data = await request.json(); } catch { return json({ error: "提交資料格式不正確。" }, 400); }
    const allowedPaths = new Set(["/dashboard/workspace-home","/dashboard/announcements","/dashboard/guide","/dashboard/guild-analytics","/dashboard/staff","/dashboard/contributions","/dashboard/tasks","/dashboard/calendar","/dashboard/suggestions","/dashboard/polls","/dashboard/forum","/dashboard/ops-logs","/dashboard/simulator","/dashboard/sessions","/dashboard/permissions"]);
    const pagePath = String(data?.path || "");
    if (!allowedPaths.has(pagePath)) return json({ error: "不支援的頁面路徑。" }, 400);
    // Cookie 速率限制可由客戶端自行更換；另以 Cloudflare 提供的來源 IP 雜湊作第二層限制。
    // 只把雜湊值交給 Rate Limiting，不保存或記錄原始 IP。
    const clientIp = request.headers.get("CF-Connecting-IP");
    if (env.API_READ_RATE_LIMITER && clientIp) {
      const ipHash = await sha256(clientIp);
      const ipLimit = await env.API_READ_RATE_LIMITER.limit({ key: "visit-ip:" + ipHash });
      if (!ipLimit.success) return json({ error: "頁面訪問記錄過於頻繁，請稍後再試。" }, 429, { "retry-after": "60" });
    }
    const cookies = parseCookies(request.headers.get("Cookie") || "");
    const visitorKey = cookies.ng_visitor || crypto.randomUUID();
    const visitorHash = await sha256(visitorKey);
    if (env.WRITE_RATE_LIMITER) {
      const limit = await env.WRITE_RATE_LIMITER.limit({ key: "visit:" + visitorHash });
      if (!limit.success) return json({ error: "頁面訪問記錄過於頻繁。" }, 429, { "retry-after": "60" });
    }
    const visitLog = (async () => {
      const visitorActorId = await getSessionActorIdForLogging(request, env);
      await env.DB.prepare(`
        INSERT INTO site_visit_logs(visitor_key_hash,actor_discord_id,path,user_agent,created_at)
        VALUES(?,?,?,?,?)
      `).bind(visitorHash, visitorActorId, pagePath,
        (request.headers.get("User-Agent") || "").slice(0, 300), nowISO()).run();
    })();
    await scheduleBackgroundWrite(ctx, visitLog, "Site visit log write failed");
    const headers = cookies.ng_visitor ? {} : { "set-cookie": cookie("ng_visitor", visitorKey, 60 * 60 * 24 * 365, secure) };
    return json({ ok: true }, 200, headers);
  }

  // 舊登入與平台邀請 OAuth 共用 IP 速率限制。
  if ([
    "/auth/login",
    "/auth/callback",
    "/auth/platform-invite/start",
    "/auth/platform-invite/callback",
    "/auth/platform/login",
    "/auth/platform/login/callback"
  ].includes(url.pathname)) {
    if (env.LOGIN_RATE_LIMITER) {
      const ipKey = await sha256(request.headers.get("CF-Connecting-IP") || "unknown");
      const limit = await env.LOGIN_RATE_LIMITER.limit({ key: ipKey });
      if (!limit.success) return json({ error: "登入請求過於頻繁，請稍後再試。" }, 429, { "retry-after": "60" });
    }
  }

  // 已加入組織的回訪會員使用獨立平台登入，不需要再次接受邀請或擁有 legacy staff row。
  if (url.pathname === "/auth/platform/login" && request.method === "GET") {
    if (env.PLATFORM_TENANCY_ENABLED !== "true") {
      return new Response("平台登入尚未啟用。", { status: 404, headers: { "cache-control": "no-store" } });
    }
    if (!env.DISCORD_CLIENT_ID || !env.DISCORD_CLIENT_SECRET) {
      return new Response("平台 Discord OAuth 尚未完成設定。", { status: 503, headers: { "cache-control": "no-store" } });
    }
    const redirectUri = getPlatformLoginRedirectUri(url, env);
    if (!redirectUri) {
      return new Response("平台登入 OAuth 回調網址設定不正確。", { status: 503, headers: { "cache-control": "no-store" } });
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    const state = crypto.randomUUID();
    const browserNonce = crypto.randomUUID();
    const browserCookieName = `ng_platform_login_${state}`;
    const saved = await savePlatformLoginOAuthState(env.DB, {
      stateHash: await sha256(state),
      browserNonceHash: await sha256(browserNonce),
      nowSeconds
    });
    if (!saved) return new Response("無法建立安全登入狀態，請重試。", { status: 503 });

    const authorize = new URL("https://discord.com/oauth2/authorize");
    authorize.searchParams.set("client_id", env.DISCORD_CLIENT_ID);
    authorize.searchParams.set("response_type", "code");
    authorize.searchParams.set("redirect_uri", redirectUri);
    authorize.searchParams.set("scope", "identify");
    authorize.searchParams.set("state", state);
    return new Response(null, {
      status: 302,
      headers: {
        "Location": authorize.toString(),
        "Set-Cookie": cookie(browserCookieName, browserNonce, 600, secure),
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer"
      }
    });
  }

  if (url.pathname === "/auth/platform/login/callback" && request.method === "GET") {
    if (env.PLATFORM_TENANCY_ENABLED !== "true") {
      return new Response("平台登入尚未啟用。", { status: 404, headers: { "cache-control": "no-store" } });
    }
    const code = url.searchParams.get("code") || "";
    const state = url.searchParams.get("state") || "";
    const validStateFormat = /^[A-Za-z0-9-]{20,100}$/.test(state);
    const browserCookieName = validStateFormat ? `ng_platform_login_${state}` : "ng_platform_login_invalid";
    const browserNonce = parseCookies(request.headers.get("Cookie") || "")[browserCookieName];
    const clearBrowserCookie = cookie(browserCookieName, "", 0, secure);
    const failPlatformLogin = (message, status) => new Response(message, {
      status,
      headers: {
        "Set-Cookie": clearBrowserCookie,
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer"
      }
    });

    if (!/^[A-Za-z0-9_-]{1,2048}$/.test(code) ||
        !validStateFormat ||
        typeof browserNonce !== "string" || browserNonce.length < 20 || browserNonce.length > 100) {
      return failPlatformLogin("平台登入驗證失敗，請重新登入。", 400);
    }
    const redirectUri = getPlatformLoginRedirectUri(url, env);
    if (!redirectUri || !env.DISCORD_CLIENT_ID || !env.DISCORD_CLIENT_SECRET) {
      return failPlatformLogin("平台 Discord OAuth 尚未完成設定。", 503);
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    const stateRecord = await consumePlatformLoginOAuthState(env.DB, {
      stateHash: await sha256(state),
      browserNonceHash: await sha256(browserNonce),
      nowSeconds
    });
    if (!stateRecord) {
      return failPlatformLogin("平台登入狀態已失效或已使用，請重新登入。", 400);
    }

    let oauth;
    try {
      const tokenResponse = await fetch("https://discord.com/api/oauth2/token", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: env.DISCORD_CLIENT_ID,
          client_secret: env.DISCORD_CLIENT_SECRET,
          grant_type: "authorization_code",
          code,
          redirect_uri: redirectUri
        })
      });
      if (!tokenResponse.ok) return failPlatformLogin("無法完成 Discord 平台登入。", 502);
      oauth = await tokenResponse.json();
    } catch {
      return failPlatformLogin("Discord OAuth 暫時無法使用，請重試。", 502);
    }
    if (!oauth || typeof oauth.access_token !== "string" ||
        oauth.access_token.length < 20 || oauth.access_token.length > 4096 ||
        String(oauth.token_type || "").toLowerCase() !== "bearer") {
      return failPlatformLogin("Discord OAuth 回應無效。", 502);
    }

    let me;
    try {
      const meResponse = await fetch(`${DISCORD_API}/users/@me`, {
        headers: { Authorization: `Bearer ${oauth.access_token}` }
      });
      if (!meResponse.ok) return failPlatformLogin("無法核實 Discord 帳戶。", 502);
      me = await meResponse.json();
    } catch {
      return failPlatformLogin("Discord 身分服務暫時無法使用。", 502);
    }
    if (!me || typeof me.id !== "string" || !/^\d{17,20}$/.test(me.id)) {
      return failPlatformLogin("Discord 身分資料無效。", 502);
    }

    const sessionToken = crypto.randomUUID() + crypto.randomUUID();
    const sessionTokenHash = await sha256(sessionToken);
    const acceptanceNowSeconds = Math.floor(Date.now() / 1000);
    const sessionExpiresAt = acceptanceNowSeconds + 60 * 60 * 12;
    const created = await createPlatformSessionForMember(env.DB, {
      actorId: me.id,
      sessionTokenHash,
      sessionExpiresAt,
      nowSeconds: acceptanceNowSeconds
    });
    if (!created) {
      return failPlatformLogin("此 Discord 帳戶尚未加入任何有效平台組織。", 403);
    }

    const headers = new Headers({
      "Location": `${url.origin}/platform-onboarding.html`,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer"
    });
    headers.append("Set-Cookie", cookie("ng_session", sessionToken, 60 * 60 * 12, secure, "Strict"));
    headers.append("Set-Cookie", clearBrowserCookie);
    return new Response(null, { status: 302, headers });
  }

  // 平台邀請 OAuth 與舊版單一社群 Staff OAuth 完全分離。
  // 原始邀請 token 只在此請求中雜湊，絕不寫入 D1、Cookie 或 Discord OAuth URL。
  if (url.pathname === "/auth/platform-invite/start" && request.method === "GET") {
    if (env.PLATFORM_TENANCY_ENABLED !== "true") {
      return new Response("平台邀請功能尚未啟用。", { status: 404, headers: { "cache-control": "no-store" } });
    }
    const inviteToken = url.searchParams.get("token") || "";
    if (!/^[A-Za-z0-9_-]{32,256}$/.test(inviteToken)) {
      return new Response("邀請連結無效。", { status: 400, headers: { "cache-control": "no-store", "referrer-policy": "no-referrer" } });
    }
    if (!env.DISCORD_CLIENT_ID || !env.DISCORD_CLIENT_SECRET) {
      return new Response("平台 Discord OAuth 尚未完成設定。", { status: 503, headers: { "cache-control": "no-store" } });
    }
    const redirectUri = getPlatformInviteRedirectUri(url, env);
    if (!redirectUri) {
      return new Response("平台邀請 OAuth 回調網址設定不正確。", { status: 503, headers: { "cache-control": "no-store" } });
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    const invitation = await findPendingInvitationByToken(
      env.DB,
      await sha256(inviteToken),
      nowSeconds
    );
    if (!invitation) {
      return new Response("邀請不存在、已過期、已撤銷或目前不可接受。", {
        status: 404,
        headers: { "cache-control": "no-store", "referrer-policy": "no-referrer" }
      });
    }

    const state = crypto.randomUUID();
    const browserNonce = crypto.randomUUID();
    const browserCookieName = `ng_platform_invite_${state}`;
    const saved = await savePlatformInvitationOAuthState(env.DB, {
      stateHash: await sha256(state),
      browserNonceHash: await sha256(browserNonce),
      invitation,
      nowSeconds
    });
    if (!saved) return new Response("無法建立安全登入狀態，請重試。", { status: 503 });

    const authorize = new URL("https://discord.com/oauth2/authorize");
    authorize.searchParams.set("client_id", env.DISCORD_CLIENT_ID);
    authorize.searchParams.set("response_type", "code");
    authorize.searchParams.set("redirect_uri", redirectUri);
    authorize.searchParams.set("scope", invitation.type === "community"
      ? "identify guilds.members.read"
      : "identify");
    authorize.searchParams.set("state", state);
    if (invitation.type === "community") authorize.searchParams.set("prompt", "consent");

    return new Response(null, {
      status: 302,
      headers: {
        "Location": authorize.toString(),
        "Set-Cookie": cookie(browserCookieName, browserNonce, 600, secure),
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer"
      }
    });
  }

  if (url.pathname === "/auth/platform-invite/callback" && request.method === "GET") {
    if (env.PLATFORM_TENANCY_ENABLED !== "true") {
      return new Response("平台邀請功能尚未啟用。", { status: 404, headers: { "cache-control": "no-store" } });
    }
    const code = url.searchParams.get("code") || "";
    const state = url.searchParams.get("state") || "";
    const validStateFormat = /^[A-Za-z0-9-]{20,100}$/.test(state);
    const browserCookieName = validStateFormat ? `ng_platform_invite_${state}` : "ng_platform_invite_invalid";
    const browserNonce = parseCookies(request.headers.get("Cookie") || "")[browserCookieName];
    const clearBrowserCookie = cookie(browserCookieName, "", 0, secure);
    const failInviteOAuth = (message, status) => new Response(message, {
      status,
      headers: {
        "Set-Cookie": clearBrowserCookie,
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer"
      }
    });

    if (!/^[A-Za-z0-9_-]{1,2048}$/.test(code) ||
        !/^[A-Za-z0-9-]{20,100}$/.test(state) ||
        typeof browserNonce !== "string" || browserNonce.length < 20 || browserNonce.length > 100) {
      return failInviteOAuth("平台邀請登入驗證失敗，請重新開啟邀請連結。", 400);
    }
    const redirectUri = getPlatformInviteRedirectUri(url, env);
    if (!redirectUri || !env.DISCORD_CLIENT_ID || !env.DISCORD_CLIENT_SECRET) {
      return failInviteOAuth("平台 Discord OAuth 尚未完成設定。", 503);
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    const stateRecord = await consumePlatformInvitationOAuthState(env.DB, {
      stateHash: await sha256(state),
      browserNonceHash: await sha256(browserNonce),
      nowSeconds
    });
    if (!stateRecord) {
      return failInviteOAuth("邀請登入狀態已失效或已使用，請重新開啟邀請連結。", 400);
    }

    const tokenBody = new URLSearchParams({
      client_id: env.DISCORD_CLIENT_ID,
      client_secret: env.DISCORD_CLIENT_SECRET,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri
    });
    let oauth;
    try {
      const tokenResponse = await fetch("https://discord.com/api/oauth2/token", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: tokenBody
      });
      if (!tokenResponse.ok) return failInviteOAuth("無法完成 Discord 邀請登入。", 502);
      oauth = await tokenResponse.json();
    } catch {
      return failInviteOAuth("Discord OAuth 暫時無法使用，請重試。", 502);
    }
    if (!oauth || typeof oauth.access_token !== "string" ||
        oauth.access_token.length < 20 || oauth.access_token.length > 4096 ||
        String(oauth.token_type || "").toLowerCase() !== "bearer") {
      return failInviteOAuth("Discord OAuth 回應無效。", 502);
    }

    let me;
    try {
      const meResponse = await fetch(`${DISCORD_API}/users/@me`, {
        headers: { Authorization: `Bearer ${oauth.access_token}` }
      });
      if (!meResponse.ok) return failInviteOAuth("無法核實 Discord 帳戶。", 502);
      me = await meResponse.json();
    } catch {
      return failInviteOAuth("Discord 身分服務暫時無法使用。", 502);
    }
    if (!me || typeof me.id !== "string" || !/^\d{17,20}$/.test(me.id)) {
      return failInviteOAuth("Discord 身分資料無效。", 502);
    }

    const invitation = await findPendingInvitationByState(
      env.DB, stateRecord, me.id, Math.floor(Date.now() / 1000)
    );
    if (!invitation) {
      return failInviteOAuth("此邀請不屬於目前登入的 Discord 帳戶，或邀請已失效。", 403);
    }

    let guildMember = null;
    if (invitation.type === "community") {
      const grantedScopes = String(oauth.scope || "").split(/\s+/);
      if (!grantedScopes.includes("guilds.members.read")) {
        return failInviteOAuth("Discord 未授予核實社群會員所需的權限。", 403);
      }
      guildMember = await fetchOAuthGuildMember({
        accessToken: oauth.access_token,
        guildId: invitation.discord_guild_id
      });
      if (!guildMember.ok) {
        const status = ["not_a_member", "membership_pending", "scope_or_access_denied", "invalid_oauth_token"].includes(guildMember.reason)
          ? 403
          : 502;
        return failInviteOAuth(
          guildMember.reason === "not_a_member"
            ? "請先加入受邀的 Discord 社群，再接受社群邀請。"
            : guildMember.reason === "membership_pending"
              ? "Discord 社群會員審核尚未完成。"
              : "無法核實 Discord 社群會員資格，請稍後重試。",
          status
        );
      }
    }

    // 平台 Session 與邀請消耗／會員建立在同一個 D1 batch 內完成。
    // 不建立 legacy staff row，也不自動授予 owner/admin 或社群權限。
    const sessionToken = crypto.randomUUID() + crypto.randomUUID();
    const sessionTokenHash = await sha256(sessionToken);
    const acceptanceNowSeconds = Math.floor(Date.now() / 1000);
    const sessionExpiresAt = acceptanceNowSeconds + 60 * 60 * 12;
    const timestamp = nowISO();
    const accepted = invitation.type === "organization"
      ? await acceptOrganizationInvitation(env.DB, {
          invitation, actorId: me.id, sessionTokenHash,
          sessionExpiresAt, nowSeconds: acceptanceNowSeconds, nowISO: timestamp
        })
      : await acceptCommunityInvitation(env.DB, {
          invitation, actorId: me.id, roleIds: guildMember.roleIds,
          nickname: guildMember.nickname, sessionTokenHash,
          sessionExpiresAt, nowSeconds: acceptanceNowSeconds, nowISO: timestamp
        });
    if (!accepted) {
      return failInviteOAuth("邀請已被使用、撤銷、過期或不再符合加入條件。", 409);
    }

    const headers = new Headers({
      "Location": `${url.origin}/platform-onboarding.html`,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer"
    });
    headers.append("Set-Cookie", cookie("ng_session", sessionToken, 60 * 60 * 12, secure, "Strict"));
    headers.append("Set-Cookie", clearBrowserCookie);
    return new Response(null, { status: 302, headers });
  }

  // 只有 /auth/login 會導向 Discord；/auth/callback 必須繼續執行下方 code/state 驗證。
  if (url.pathname === "/auth/login") {
    const state = crypto.randomUUID();

    await env.DB.prepare(
      "INSERT INTO oauth_states(state,expires_at) VALUES(?,?)"
    ).bind(
      state,
      Math.floor(Date.now() / 1000) + 600
    ).run();

    const authorize = new URL(
      "https://discord.com/oauth2/authorize"
    );

    authorize.searchParams.set("client_id", env.DISCORD_CLIENT_ID);
    authorize.searchParams.set("response_type", "code");
    authorize.searchParams.set("redirect_uri", `${url.origin}/auth/callback`);
    authorize.searchParams.set("scope", "identify");
    authorize.searchParams.set("state", state);

    return new Response(null, {
      status: 302,
      headers: {
        "Location": authorize.toString(),
        "Set-Cookie": cookie("ng_oauth_state", state, 600, secure)
      }
    });
  }

  // Discord OAuth 回調
  if (url.pathname === "/auth/callback") {
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");

    const browserState = parseCookies(
      request.headers.get("Cookie") || ""
    ).ng_oauth_state;

    if (!code || !state || state.length > 100 || browserState !== state) {
      return new Response("登入驗證失敗，請返回網站重試。", { status: 400 });
    }

    // 一次性消耗 OAuth state，防止同一回調被重放。
    const saved = await env.DB.prepare(`
      DELETE FROM oauth_states WHERE state=? AND expires_at>? RETURNING state
    `).bind(state, Math.floor(Date.now() / 1000)).first();
    if (!saved) return new Response("登入驗證已失效，請重新登入。", { status: 400 });

    const body = new URLSearchParams({
      client_id: env.DISCORD_CLIENT_ID,
      client_secret: env.DISCORD_CLIENT_SECRET,
      grant_type: "authorization_code",
      code,
      redirect_uri: `${url.origin}/auth/callback`
    });

    const tokenRes = await fetch(
      "https://discord.com/api/oauth2/token",
      {
        method: "POST",
        headers: {
          "content-type": "application/x-www-form-urlencoded"
        },
        body
      }
    );

    if (!tokenRes.ok) {
      return new Response(
        "無法完成 Discord 登入。",
        { status: 502 }
      );
    }

    const oauth = await tokenRes.json();

    const meRes = await fetch(
      `${DISCORD_API}/users/@me`,
      {
        headers: {
          Authorization: `Bearer ${oauth.access_token}`
        }
      }
    );

    if (!meRes.ok) {
      return new Response(
        "無法讀取 Discord 使用者資料。",
        { status: 502 }
      );
    }

    const me = await meRes.json();

    let member;

    try {
      member = await discordFetch(
        `${DISCORD_API}/guilds/${env.DISCORD_GUILD_ID}/members/${me.id}`,
        env.DISCORD_BOT_TOKEN
      );
    } catch {
      return new Response(
        "你未能通過夜神教工作人員伺服器驗證，或 Bot 尚未正確設定。",
        { status: 403 }
      );
    }

    const mapping = roleMap(env);

    const matched = (member.roles || [])
      .map(id => ({ id, cfg: mapping[id] }))
      .filter(x => x.cfg);

    if (!matched.length) {
      return new Response(
        "你的 Discord 身分組不在工作人員授權名單內。",
        { status: 403 }
      );
    }

    matched.sort(
      (a, b) => (b.cfg.rank || 0) - (a.cfg.rank || 0)
    );

    const chosen = matched[0];

    const old = await env.DB.prepare(
      "SELECT first_seen_at FROM staff WHERE discord_id=?"
    ).bind(me.id).first();

    const firstSeen = old?.first_seen_at || nowISO();

    const avatar = me.avatar
      ? `https://cdn.discordapp.com/avatars/${me.id}/${me.avatar}.png?size=128`
      : null;

    await env.DB.prepare(`
      INSERT INTO staff(
        discord_id, username, global_name, avatar, nickname,
        role_ids_json, role_title, rank, can_manage, status,
        first_seen_at, last_seen_at
      )
      VALUES(?,?,?,?,?,?,?,?,?,'active',?,?)
      ON CONFLICT(discord_id) DO UPDATE SET
        username=excluded.username,
        global_name=excluded.global_name,
        avatar=excluded.avatar,
        nickname=excluded.nickname,
        role_ids_json=excluded.role_ids_json,
        role_title=excluded.role_title,
        rank=excluded.rank,
        can_manage=excluded.can_manage,
        status='active',
        last_seen_at=excluded.last_seen_at
    `).bind(
      me.id,
      me.username,
      me.global_name || null,
      avatar,
      member.nick || null,
      JSON.stringify(member.roles || []),
      chosen.cfg.title,
      chosen.cfg.rank || 0,
      chosen.cfg.canManage ? 1 : 0,
      firstSeen,
      nowISO()
    ).run();

    // 登入審計及訪客歸因屬非核心分析資料；不得因其寫入失敗而阻斷已驗證使用者建立 Session。
    try {
      await env.DB.prepare(`
        INSERT INTO system_activity_logs(actor_discord_id,event_type,method,route,status_code,details,created_at)
        VALUES(?, 'login_success', 'GET', '/auth/callback', 302, ?, ?)
      `).bind(me.id, JSON.stringify({ username: me.username }), nowISO()).run();
    } catch (error) {
      console.warn("Login activity log write failed:", error?.message || error);
    }

    // 將登入前使用同一訪客 Cookie 的匿名訪問紀錄關聯至已驗證的 Discord 帳戶。
    // 此分析操作同樣採 best-effort，不影響 OAuth 登入及 Session 安全性。
    const visitorKey = parseCookies(request.headers.get("Cookie") || "").ng_visitor;
    if (visitorKey) {
      try {
        const visitorHash = await sha256(visitorKey);
        await env.DB.prepare(`
          UPDATE site_visit_logs
          SET actor_discord_id=?
          WHERE visitor_key_hash=? AND actor_discord_id IS NULL
        `).bind(me.id, visitorHash).run();
      } catch (error) {
        console.warn("Login visitor attribution failed:", error?.message || error);
      }
    }

    const sessionToken =
      crypto.randomUUID() + crypto.randomUUID();

    const sessionCreatedAt = Math.floor(Date.now() / 1000);
    // 12 小時絕對期限；閒置 30 分鐘即失效。
    const expires = sessionCreatedAt + 60 * 60 * 12;

    await env.DB.prepare(`
      INSERT INTO sessions(token_hash,discord_id,expires_at,last_seen_at)
      VALUES(?,?,?,?)
    `).bind(
      await sha256(sessionToken),
      me.id,
      expires,
      sessionCreatedAt
    ).run();

    const redirectHeaders = new Headers({
      "Location": `${url.origin}/`
    });

    redirectHeaders.append(
      "Set-Cookie",
      cookie("ng_session", sessionToken, 60 * 60 * 12, secure, "Strict")
    );

    redirectHeaders.append(
      "Set-Cookie",
      cookie("ng_oauth_state", "", 0, secure)
    );

    return new Response(null, {
      status: 302,
      headers: redirectHeaders
    });
  }

  // 公開伺服器識別圖示：只回傳 Discord CDN 圖片網址及非敏感 hash。
  // 圖示由 Cache API 長期保存，前端亦會使用 localStorage 快取。
  if (url.pathname === "/public/guild-icon" && request.method === "GET") {
    const info = await getDiscordGuildIconInfo(env);
    return new Response(JSON.stringify({ iconUrl: info.url, iconHash: info.iconHash }), {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "public, max-age=43200, stale-while-revalidate=300",
        "x-content-type-options": "nosniff"
      }
    });
  }

  // 登入者資料及其權限
  if (url.pathname === "/api/me" && request.method === "GET") {
    const actor = await getSession(request, env);

    if (!actor) {
      return json({ staff: null }, 401);
    }

    // /api/me 在一般 /api/ 路由前處理，因此必須自行套用相同讀取速率限制。
    if (env.API_READ_RATE_LIMITER) {
      const readLimit = await env.API_READ_RATE_LIMITER.limit({ key: actor.discord_id });
      if (!readLimit.success) {
        return json({ error: "讀取請求過於頻繁，請稍後再試。" }, 429, { "retry-after": "60" });
      }
    }

    const permissions = await getActorPermissions(env, actor);

    return json({
      staff: publicStaff(actor),
      permissions: [...permissions]
    });
  }

  // 登出
  if (url.pathname === "/auth/logout" && request.method === "POST") {
    const token = parseCookies(
      request.headers.get("Cookie") || ""
    ).ng_session;

    if (token) {
      await env.DB.prepare(
        "DELETE FROM sessions WHERE token_hash=?"
      ).bind(await sha256(token)).run();
    }

    return json(
      { ok: true },
      200,
      { "set-cookie": cookie("ng_session", "", 0, secure, "Strict") }
    );
  }

  // API 身分驗證
  if (url.pathname.startsWith("/api/")) {
    const actor = await getSession(request, env);

    if (!actor) {
      return json({ error: "請先登入" }, 401);
    }

    // 已登入 API 讀取亦設獨立速率上限，避免合法帳戶被濫用來大量抽取資料。
    if (request.method === "GET" && env.API_READ_RATE_LIMITER) {
      const readLimit = await env.API_READ_RATE_LIMITER.limit({ key: actor.discord_id });
      if (!readLimit.success) {
        return json({ error: "讀取請求過於頻繁，請稍後再試。" }, 429, { "retry-after": "60" });
      }
    }

    const isWriteRequest = ["POST", "PUT", "PATCH", "DELETE"].includes(request.method);
    if (isWriteRequest && env.WRITE_RATE_LIMITER) {
      const limit = await env.WRITE_RATE_LIMITER.limit({ key: actor.discord_id });
      if (!limit.success) return json({ error: "短時間內操作次數過多，請稍後再試。" }, 429, { "retry-after": "60" });
    }

    const permissions = await getActorPermissions(env, actor);

    // 個人工作總覽：僅彙整登入者有權查看的現有資料；所有查詢合併為單一 D1 batch。
    if (url.pathname === "/api/workspace/overview" && request.method === "GET") {
      const workspaceNow = new Date(Date.now() + 8 * 60 * 60 * 1000);
      const workspaceDate = workspaceNow.toISOString().slice(0, 10);
      const workspaceEndDate = new Date(workspaceNow.getTime() + 13 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const visible = {
        tasks: hasPermission(permissions, "tasks.view"),
        announcements: hasPermission(permissions, "announcements.view"),
        calendar: hasPermission(permissions, "calendar.view")
      };
      const statements = [];
      const positions = {};
      const addQuery = (key, sql, values) => {
        positions[key] = statements.length;
        statements.push(env.DB.prepare(sql).bind(...values));
      };

      if (visible.tasks) {
        addQuery("taskSummary",
          "SELECT COUNT(*) AS open_count, SUM(CASE WHEN due_date IS NOT NULL AND due_date < ? THEN 1 ELSE 0 END) AS overdue_count, SUM(CASE WHEN due_date = ? THEN 1 ELSE 0 END) AS due_today_count FROM team_tasks WHERE status IN ('open','in_progress') AND (assignee_discord_id=? OR created_by_discord_id=?)",
          [workspaceDate, workspaceDate, actor.discord_id, actor.discord_id]);
        addQuery("taskItems",
          "SELECT id,title,status,due_date,updated_at FROM team_tasks WHERE status IN ('open','in_progress') AND (assignee_discord_id=? OR created_by_discord_id=?) ORDER BY CASE WHEN due_date IS NOT NULL AND due_date < ? THEN 0 WHEN due_date = ? THEN 1 WHEN due_date IS NULL THEN 3 ELSE 2 END, due_date ASC, updated_at DESC LIMIT 6",
          [actor.discord_id, actor.discord_id, workspaceDate, workspaceDate]);
      }
      if (visible.announcements) {
        addQuery("announcementSummary",
          "SELECT COUNT(*) AS unread_count FROM announcements a LEFT JOIN announcement_reads r ON r.announcement_id=a.id AND r.discord_id=? WHERE a.status='published' AND (a.expires_at IS NULL OR a.expires_at>=?) AND r.read_at IS NULL",
          [actor.discord_id, workspaceDate]);
        addQuery("announcementItems",
          "SELECT a.id,a.title,a.is_pinned,a.published_at FROM announcements a LEFT JOIN announcement_reads r ON r.announcement_id=a.id AND r.discord_id=? WHERE a.status='published' AND (a.expires_at IS NULL OR a.expires_at>=?) AND r.read_at IS NULL ORDER BY a.is_pinned DESC,COALESCE(a.published_at,a.created_at) DESC,a.id DESC LIMIT 5",
          [actor.discord_id, workspaceDate]);
      }
      if (visible.calendar) {
        addQuery("calendarSummary",
          "SELECT COUNT(*) AS upcoming_count FROM calendar_events WHERE event_date>=? AND event_date<=?",
          [workspaceDate, workspaceEndDate]);
        addQuery("calendarItems",
          "SELECT id,title,event_date,start_time,end_time,all_day,category,location FROM calendar_events WHERE event_date>=? AND event_date<=? ORDER BY event_date ASC,all_day DESC,start_time ASC,id ASC LIMIT 5",
          [workspaceDate, workspaceEndDate]);
      }

      const results = statements.length ? await env.DB.batch(statements) : [];
      const first = key => results[positions[key]]?.results?.[0] || {};
      const rows = key => results[positions[key]]?.results || [];
      const numeric = value => Math.max(0, Number(value || 0));
      return json({
        generatedAt: nowISO(),
        date: workspaceDate,
        windowEndDate: workspaceEndDate,
        sections: {
          tasks: {
            visible: visible.tasks,
            openCount: visible.tasks ? numeric(first("taskSummary").open_count) : null,
            overdueCount: visible.tasks ? numeric(first("taskSummary").overdue_count) : null,
            dueTodayCount: visible.tasks ? numeric(first("taskSummary").due_today_count) : null,
            items: visible.tasks ? rows("taskItems") : []
          },
          announcements: {
            visible: visible.announcements,
            unreadCount: visible.announcements ? numeric(first("announcementSummary").unread_count) : null,
            items: visible.announcements ? rows("announcementItems") : []
          },
          calendar: {
            visible: visible.calendar,
            upcomingCount: visible.calendar ? numeric(first("calendarSummary").upcoming_count) : null,
            items: visible.calendar ? rows("calendarItems") : []
          }
        }
      }, 200, { "cache-control": "private, no-store" });
    }

    // 個人通知中心：只允許讀取及修改登入者自己的通知，不依賴前端權限判斷。
    if (url.pathname === "/api/notifications" && request.method === "GET") {
      const [result, unread] = await Promise.all([
        env.DB.prepare(`
          SELECT id,type,title,body,target_tab,entity_id,actor_discord_id,created_at,read_at
          FROM staff_notifications
          WHERE recipient_discord_id=?
          ORDER BY id DESC
          LIMIT 100
        `).bind(actor.discord_id).all(),
        env.DB.prepare("SELECT COUNT(*) AS count FROM staff_notifications WHERE recipient_discord_id=? AND read_at IS NULL")
          .bind(actor.discord_id).first()
      ]);
      return json({
        notifications: result.results || [],
        unreadCount: Number(unread?.count || 0)
      }, 200, { "cache-control": "private, no-store" });
    }
    if (url.pathname === "/api/notifications/read-all" && request.method === "POST") {
      const timestamp = nowISO();
      const result = await env.DB.prepare(
        "UPDATE staff_notifications SET read_at=? WHERE recipient_discord_id=? AND read_at IS NULL"
      ).bind(timestamp, actor.discord_id).run();
      return json({ ok:true, updated:Number(result.meta?.changes || 0) });
    }
    const notificationReadRoute = url.pathname.split("/");
    if (notificationReadRoute.length === 5 && notificationReadRoute[1] === "api" && notificationReadRoute[2] === "notifications" && /^\d+$/.test(notificationReadRoute[3]) && notificationReadRoute[4] === "read" && request.method === "POST") {
      const notificationId = Number(notificationReadRoute[3]);
      if (!Number.isSafeInteger(notificationId) || notificationId < 1) return json({ error:"通知編號不正確" },400);
      const result = await env.DB.prepare(
        "UPDATE staff_notifications SET read_at=? WHERE id=? AND recipient_discord_id=? AND read_at IS NULL"
      ).bind(nowISO(),notificationId,actor.discord_id).run();
      if (!Number(result.meta?.changes || 0)) {
        const existing = await env.DB.prepare(
          "SELECT id,read_at FROM staff_notifications WHERE id=? AND recipient_discord_id=?"
        ).bind(notificationId,actor.discord_id).first();
        if (!existing) return json({ error:"找不到該通知" },404);
      }
      return json({ ok:true,id:notificationId });
    }

    // 全站搜尋：每個模組獨立檢查查看權限，搜尋結果不會擴大既有資料存取範圍。
    if (url.pathname === "/api/search" && request.method === "GET") {
      const query = String(url.searchParams.get("q") || "").trim().slice(0,80);
      if (query.length < 2) return json({ results:[] },200,{ "cache-control":"private, no-store" });
      const pattern = "%" + query + "%";
      const tasksPromise = hasPermission(permissions,"tasks.view")
        ? env.DB.prepare("SELECT id,title,description AS snippet,updated_at AS sort_at,'tasks' AS target_tab FROM team_tasks WHERE title LIKE ? OR description LIKE ? ORDER BY updated_at DESC,id DESC LIMIT 5").bind(pattern,pattern).all()
        : Promise.resolve({results:[]});
      const announcementsPromise = hasPermission(permissions,"announcements.view")
        ? env.DB.prepare("SELECT id,title,substr(body,1,180) AS snippet,COALESCE(published_at,updated_at) AS sort_at,'announcements' AS target_tab FROM announcements WHERE status='published' AND (expires_at IS NULL OR expires_at>=substr(?,1,10)) AND (title LIKE ? OR body LIKE ?) ORDER BY is_pinned DESC,COALESCE(published_at,updated_at) DESC,id DESC LIMIT 5").bind(nowISO(),pattern,pattern).all()
        : Promise.resolve({results:[]});
      const calendarPromise = hasPermission(permissions,"calendar.view")
        ? env.DB.prepare("SELECT id,title,description AS snippet,event_date AS sort_at,'calendar' AS target_tab FROM calendar_events WHERE title LIKE ? OR description LIKE ? ORDER BY event_date DESC,id DESC LIMIT 5").bind(pattern,pattern).all()
        : Promise.resolve({results:[]});
      const [tasks,announcements,calendar] = await Promise.all([tasksPromise,announcementsPromise,calendarPromise]);
      const results = [
        ...(tasks.results || []).map(item => ({...item,kind:"task"})),
        ...(announcements.results || []).map(item => ({...item,kind:"announcement"})),
        ...(calendar.results || []).map(item => ({...item,kind:"calendar"}))
      ].sort((a,b) => String(b.sort_at || "").localeCompare(String(a.sort_at || ""))).slice(0,15);
      return json({ results },200,{ "cache-control":"private, no-store" });
    }

    // 伺服器分析：由獨立的 guild.analytics.view 權限控制。
    if (url.pathname === "/api/guild-analytics" && request.method === "GET") {
      if (!hasPermission(permissions, "guild.analytics.view")) {
        return json({ error: "沒有查看伺服器分析的權限" }, 403);
      }
      try {
        return json(await getDiscordGuildAnalytics(env, url.searchParams.get("refresh") === "1"), 200, { "cache-control": "private, no-store" });
      } catch (error) {
        console.error("Guild analytics failed:", error?.message || error);
        return json({ error: "暫時無法取得 Discord 伺服器分析資料，請稍後重試。" }, 502);
      }
    }

    // 營運方專屬：查看登入工作階段摘要（不輸出 Session Token 或其雜湊）。
    if (url.pathname === "/api/ops/sessions" && request.method === "GET") {
      if (!hasPermission(permissions, "permissions.manage")) {
        return json({ error: "只有營運方可以查看登入工作階段" }, 403);
      }
      const now = Math.floor(Date.now() / 1000);
      const idleCutoff = now - 30 * 60;
      const cleanup = await env.DB.prepare(
        "DELETE FROM sessions WHERE expires_at<=? OR last_seen_at<?"
      ).bind(now, idleCutoff).run();
      const rows = await env.DB.prepare(`
        SELECT s.discord_id, st.username, st.global_name, st.nickname, st.role_title,
               COUNT(*) AS session_count, MAX(s.last_seen_at) AS last_seen_at,
               MAX(s.expires_at) AS latest_expiry
        FROM sessions s
        INNER JOIN staff st ON st.discord_id=s.discord_id
        WHERE st.status='active' AND s.expires_at>? AND s.last_seen_at>=?
        GROUP BY s.discord_id, st.username, st.global_name, st.nickname, st.role_title
        ORDER BY last_seen_at DESC
        LIMIT 200
      `).bind(now, idleCutoff).all();
      return json({
        sessions: rows.results || [],
        expiredCleaned: Number(cleanup.meta?.changes || 0),
        idleTimeoutSeconds: 1800
      });
    }

    const revokeSessionsRoute = url.pathname.match(/^\/api\/ops\/sessions\/(\d{17,20})\/revoke$/);
    if (revokeSessionsRoute && request.method === "POST") {
      if (!hasPermission(permissions, "permissions.manage")) {
        return json({ error: "只有營運方可以撤銷其他帳戶的登入工作階段" }, 403);
      }
      const targetId = revokeSessionsRoute[1];
      if (targetId === actor.discord_id) {
        return json({ error: "不能透過此功能撤銷自己的工作階段；請使用登出功能。" }, 400);
      }
      const target = await env.DB.prepare(
        "SELECT discord_id FROM staff WHERE discord_id=?"
      ).bind(targetId).first();
      if (!target) return json({ error: "找不到該工作人員" }, 404);
      const results = await runAtomic(env, [
        env.DB.prepare("DELETE FROM sessions WHERE discord_id=?").bind(targetId),
        auditStatement(env, actor.discord_id, "staff_sessions_revoked", targetId,
          JSON.stringify({ reason: "operator_revocation" }))
      ]);
      const revoked = Number(results?.[0]?.meta?.changes || 0);
      return json({ ok: true, revoked });
    }

    // 權限模擬器資料：只有真實營運方可讀取；模擬權限不會送回伺服器授權層
    if (url.pathname === "/api/permission-simulator" && request.method === "GET") {
      if (!hasPermission(permissions, "permissions.manage")) {
        return json({ error: "只有營運方可以使用權限模擬器" }, 403);
      }
      const roles = roleMap(env);
      const roleIds = Object.keys(roles);
      const placeholders = roleIds.map(() => "?").join(",");
      const result = roleIds.length ? await env.DB.prepare(`
        SELECT role_id, permission, granted FROM role_permissions
        WHERE role_id IN (${placeholders}) ORDER BY permission, role_id
      `).bind(...roleIds).all() : { results: [] };
      const allPermissions = [...new Set((result.results || []).map(row => row.permission))].sort();
      return json({ roles, permissions: allPermissions, grants: result.results || [] });
    }

    // 完整權限管理：僅真實營運方可讀寫；保護所有具 canManage 標記的營運角色，避免自我鎖死。
    if (url.pathname === "/api/ops/permissions" && request.method === "GET") {
      if (!hasPermission(permissions, "permissions.manage")) return json({ error: "只有營運方可以管理權限" }, 403);
      const roles = roleMap(env);
      const result = await env.DB.prepare("SELECT role_id, permission, granted FROM role_permissions ORDER BY permission, role_id").all();
      const grants = (result.results || []).filter(row => Object.prototype.hasOwnProperty.call(roles, row.role_id));
      const allPermissions = [...new Set(grants.map(row => row.permission))].sort();
      return json({ roles, permissions: allPermissions, grants });
    }

    const rolePermissionRoute = url.pathname.match(/^\/api\/ops\/permissions\/(\d{17,20})$/);
    if (rolePermissionRoute && request.method === "PUT") {
      if (!hasPermission(permissions, "permissions.manage")) return json({ error: "只有營運方可以管理權限" }, 403);
      const roleId = rolePermissionRoute[1];
      const roles = roleMap(env);
      const role = roles[roleId];
      if (!role) return json({ error: "找不到已配置的 Discord 身分組" }, 404);
      let data;
      try { data = await request.json(); } catch { return json({ error: "提交資料格式不正確" }, 400); }
      if (!data || typeof data !== "object" || Array.isArray(data) || !data.grants || typeof data.grants !== "object" || Array.isArray(data.grants)) {
        return json({ error: "權限設定格式不正確" }, 400);
      }
      const catalogResult = await env.DB.prepare("SELECT DISTINCT permission FROM role_permissions ORDER BY permission").all();
      const catalog = (catalogResult.results || []).map(row => row.permission);
      const submitted = Object.keys(data.grants);
      if (submitted.length !== catalog.length || submitted.some(key => !catalog.includes(key)) ||
          catalog.some(key => typeof data.grants[key] !== "boolean")) {
        return json({ error: "權限清單不完整或包含不支援的項目，請重新載入後再試。" }, 400);
      }
      const existingManageGrant = await env.DB.prepare(
        "SELECT granted FROM role_permissions WHERE role_id=? AND permission='permissions.manage'"
      ).bind(roleId).first();
      const hasExistingManageGrant = Number(existingManageGrant?.granted || 0) === 1;
      if (data.grants["permissions.manage"] !== hasExistingManageGrant) {
        return json({ error: "權限管理入口屬於受保護的營運授權，不能在一般身分組權限編輯器內新增或撤銷。" }, 400);
      }
      const timestamp = nowISO();
      const statements = catalog.map(permission => env.DB.prepare(`
        INSERT INTO role_permissions(role_id, permission, granted)
        VALUES(?,?,?)
        ON CONFLICT(role_id, permission) DO UPDATE SET granted=excluded.granted
      `).bind(roleId, permission, data.grants[permission] ? 1 : 0));
      statements.push(auditStatement(env, actor.discord_id, "role_permissions_updated", roleId,
        JSON.stringify({ roleTitle: String(role.title || "").slice(0, 100), permissionsChanged: catalog.length, updatedAt: timestamp })));
      await runAtomic(env, statements);
      return json({ ok: true, roleId, updated: catalog.length });
    }


    // 公告中心：閱讀、建立及管理權限分離；已讀狀態按工作人員獨立保存。
    if (url.pathname === "/api/announcements" && request.method === "GET") {
      if (!hasPermission(permissions, "announcements.view")) return json({ error: "沒有查看公告的權限" }, 403);
      const rows = await env.DB.prepare(`
        SELECT a.id,a.title,a.body,a.status,a.is_pinned,a.expires_at,a.created_by_discord_id,
               a.created_at,a.updated_at,a.published_at,
               COALESCE(s.nickname,s.global_name,s.username,a.created_by_discord_id) AS creator_name,
               r.read_at
        FROM announcements a
        LEFT JOIN staff s ON s.discord_id=a.created_by_discord_id
        LEFT JOIN announcement_reads r ON r.announcement_id=a.id AND r.discord_id=?
        WHERE (?=1 OR (a.status='published' AND (a.expires_at IS NULL OR a.expires_at >= substr(?,1,10))))
        ORDER BY CASE WHEN a.status='published' AND (a.expires_at IS NULL OR a.expires_at >= substr(?,1,10)) THEN 0 ELSE 1 END,
                 a.is_pinned DESC,COALESCE(a.published_at,a.updated_at) DESC,a.id DESC
        LIMIT 200
      `).bind(actor.discord_id, hasPermission(permissions,"announcements.manage") ? 1 : 0, nowISO(), nowISO()).all();
      return json({ announcements: rows.results || [], canCreate: hasPermission(permissions,"announcements.create"), canManage: hasPermission(permissions,"announcements.manage") }, 200, { "cache-control": "private, no-store" });
    }
    if (url.pathname === "/api/announcements" && request.method === "POST") {
      if (!hasPermission(permissions, "announcements.create")) return json({ error: "沒有建立公告的權限" }, 403);
      let data;
      try { data = await request.json(); } catch { return json({ error: "提交資料格式不正確" }, 400); }
      const title = String(data?.title || "").trim();
      const body = String(data?.body || "").trim();
      const expiresAt = String(data?.expiresAt || "").trim();
      if (!title || title.length > 160 || !body || body.length > 5000) return json({ error: "標題不可留空或超過 160 字；公告內容不可留空或超過 5,000 字。" }, 400);
      if (expiresAt && !isValidDateOnly(expiresAt)) return json({ error: "下架日期格式不正確" }, 400);
      const timestamp = nowISO();
      const status = data?.publish === false ? "draft" : "published";
      const statements = [
        env.DB.prepare("INSERT INTO announcements(title,body,status,expires_at,created_by_discord_id,updated_by_discord_id,created_at,updated_at,published_at) VALUES(?,?,?,?,?,?,?,?,?)")
          .bind(title,body,status,expiresAt || null,actor.discord_id,actor.discord_id,timestamp,timestamp,status === "published" ? timestamp : null)
      ];
      if (status === "published") {
        statements.push(env.DB.prepare(`
          INSERT INTO staff_notifications(recipient_discord_id,type,title,body,target_tab,entity_id,actor_discord_id,created_at)
          SELECT discord_id,'announcement_published','有新公告發布',?,'announcements',last_insert_rowid(),?,?
          FROM staff st WHERE st.status='active' AND st.discord_id<>?
            AND EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(st.role_ids_json) THEN st.role_ids_json ELSE '[]' END) r JOIN role_permissions p ON p.role_id=r.value WHERE p.permission='announcements.view' AND p.granted=1)
          ORDER BY st.discord_id LIMIT 500
        `).bind(title,actor.discord_id,timestamp,actor.discord_id));
      }
      statements.push(auditStatement(env,actor.discord_id,"announcement_created",null,JSON.stringify({title:title.slice(0,160),status,expiresAt:expiresAt || null})));
      const results = await runAtomic(env,statements);
      return json({ ok:true,id:Number(results?.[0]?.meta?.last_row_id || 0),status },201);
    }
    const announcementRoute = url.pathname.match(/^\/api\/announcements\/(\d+)$/);
    if (announcementRoute && request.method === "PATCH") {
      if (!hasPermission(permissions, "announcements.manage")) return json({ error: "沒有管理公告的權限" }, 403);
      const id = Number(announcementRoute[1]);
      if (!Number.isSafeInteger(id) || id < 1) return json({ error: "公告編號不正確" }, 400);
      let data;
      try { data = await request.json(); } catch { return json({ error: "提交資料格式不正確" }, 400); }
      const current = await env.DB.prepare("SELECT id,title,status,is_pinned FROM announcements WHERE id=?").bind(id).first();
      if (!current) return json({ error: "找不到該公告" }, 404);
      const action = String(data?.action || "");
      const timestamp = nowISO();
      let statement, auditAction, detail;
      if (action === "publish") {
        statement = env.DB.prepare("UPDATE announcements SET status='published',published_at=COALESCE(published_at,?),updated_by_discord_id=?,updated_at=? WHERE id=?").bind(timestamp,actor.discord_id,timestamp,id);
        if (current.status !== "published") detail = { title:current.title, notifyRecipients:true };
        auditAction = "announcement_published";
      } else if (action === "archive") {
        statement = env.DB.prepare("UPDATE announcements SET status='archived',updated_by_discord_id=?,updated_at=? WHERE id=?").bind(actor.discord_id,timestamp,id);
        auditAction = "announcement_archived";
      } else if (action === "pin" || action === "unpin") {
        statement = env.DB.prepare("UPDATE announcements SET is_pinned=?,updated_by_discord_id=?,updated_at=? WHERE id=?").bind(action === "pin" ? 1 : 0,actor.discord_id,timestamp,id);
        auditAction = action === "pin" ? "announcement_pinned" : "announcement_unpinned";
      } else if (action === "edit") {
        const title = String(data?.title || "").trim(), body = String(data?.body || "").trim(), expiresAt = String(data?.expiresAt || "").trim();
        if (!title || title.length > 160 || !body || body.length > 5000) return json({ error: "標題或內容格式不正確" }, 400);
        if (expiresAt && !isValidDateOnly(expiresAt)) return json({ error: "下架日期格式不正確" }, 400);
        statement = env.DB.prepare("UPDATE announcements SET title=?,body=?,expires_at=?,updated_by_discord_id=?,updated_at=? WHERE id=?").bind(title,body,expiresAt || null,actor.discord_id,timestamp,id);
        auditAction = "announcement_edited";
        detail = {title:title.slice(0,160)};
      } else return json({ error: "不支援的公告操作" }, 400);
      const statements = [statement];
      if (action === "publish" && detail?.notifyRecipients) {
        statements.push(env.DB.prepare(`
          INSERT INTO staff_notifications(recipient_discord_id,type,title,body,target_tab,entity_id,actor_discord_id,created_at)
          SELECT discord_id,'announcement_published','有新公告發布',?,'announcements',?,?,?
          FROM staff st WHERE st.status='active' AND st.discord_id<>?
            AND EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(st.role_ids_json) THEN st.role_ids_json ELSE '[]' END) r JOIN role_permissions p ON p.role_id=r.value WHERE p.permission='calendar.view' AND p.granted=1)
          ORDER BY st.discord_id LIMIT 500
        `).bind(current.title,id,actor.discord_id,timestamp,actor.discord_id));
        detail = { title:current.title };
      }
      statements.push(auditStatement(env,actor.discord_id,auditAction,String(id),JSON.stringify(detail || {title:current.title})));
      await runAtomic(env,statements);
      return json({ok:true,id,action});
    }
    const announcementReadRoute = url.pathname.match(/^\/api\/announcements\/(\d+)\/read$/);
    if (announcementReadRoute && request.method === "POST") {
      if (!hasPermission(permissions, "announcements.view")) return json({ error: "沒有查看公告的權限" }, 403);
      const id = Number(announcementReadRoute[1]);
      if (!Number.isSafeInteger(id) || id < 1) return json({ error: "公告編號不正確" }, 400);
      const published = await env.DB.prepare("SELECT id FROM announcements WHERE id=? AND status='published' AND (expires_at IS NULL OR expires_at>=?)").bind(id,nowISO().slice(0,10)).first();
      if (!published) return json({ error: "公告不存在或已下架" }, 404);
      await env.DB.prepare("INSERT INTO announcement_reads(announcement_id,discord_id,read_at) VALUES(?,?,?) ON CONFLICT(announcement_id,discord_id) DO NOTHING").bind(id,actor.discord_id,nowISO()).run();
      return json({ok:true,id});
    }

    // 團隊行事曆：所有獲授權工作人員可查看及回覆；建立、編輯及刪除分別受權限控制。
    if (url.pathname === "/api/calendar" && request.method === "GET") {
      if (!hasPermission(permissions, "calendar.view")) return json({ error: "沒有查看團隊行事曆的權限" }, 403);
      const rows = await env.DB.prepare(`
        SELECT e.id,e.title,e.description,e.event_date,e.start_time,e.end_time,e.all_day,e.category,
               e.location,e.event_url,e.created_by_discord_id,e.created_at,e.updated_at,
               COALESCE(s.nickname,s.global_name,s.username,e.created_by_discord_id) AS creator_name,
               (SELECT COUNT(*) FROM calendar_rsvps r WHERE r.event_id=e.id AND r.status='attending') AS attending_count,
               (SELECT COUNT(*) FROM calendar_rsvps r WHERE r.event_id=e.id AND r.status='maybe') AS maybe_count,
               (SELECT COUNT(*) FROM calendar_rsvps r WHERE r.event_id=e.id AND r.status='declined') AS declined_count,
               (SELECT r.status FROM calendar_rsvps r WHERE r.event_id=e.id AND r.discord_id=?) AS my_rsvp
        FROM calendar_events e
        LEFT JOIN staff s ON s.discord_id=e.created_by_discord_id
        ORDER BY e.event_date ASC, e.all_day DESC, e.start_time ASC, e.id ASC
        LIMIT 500
      `).bind(actor.discord_id).all();
      return json({
        events: rows.results || [],
        canCreate: hasPermission(permissions,"calendar.create"),
        canManage: hasPermission(permissions,"calendar.manage")
      }, 200, { "cache-control": "private, no-store" });
    }
    if (url.pathname === "/api/calendar" && request.method === "POST") {
      if (!hasPermission(permissions, "calendar.create")) return json({ error: "沒有建立行事曆項目的權限" }, 403);
      let data;
      try { data = await request.json(); } catch { return json({ error: "提交資料格式不正確" }, 400); }
      const title = String(data?.title || "").trim();
      const description = String(data?.description || "").trim();
      const eventDate = String(data?.eventDate || "").trim();
      const allDay = data?.allDay === true;
      const startTime = allDay ? "" : String(data?.startTime || "").trim();
      const endTime = allDay ? "" : String(data?.endTime || "").trim();
      const category = String(data?.category || "other");
      const location = String(data?.location || "").trim();
      const eventUrl = String(data?.eventUrl || "").trim();
      if (!title || title.length > 120 || description.length > 2000) return json({ error: "標題不可留空或超過 120 字；說明最多 2,000 字。" }, 400);
      if (!isValidDateOnly(eventDate)) return json({ error: "活動日期格式不正確。" }, 400);
      if ((startTime && !/^(?:[01]\\d|2[0-3]):[0-5]\\d$/.test(startTime)) || (endTime && !/^(?:[01]\\d|2[0-3]):[0-5]\\d$/.test(endTime)) || (endTime && !startTime) || (startTime && endTime && endTime <= startTime)) return json({ error: "開始及結束時間不正確；結束時間必須晚於開始時間。" }, 400);
      if (!["meeting","event","deadline","other"].includes(category)) return json({ error: "活動類別不正確。" }, 400);
      if (location.length > 160 || eventUrl.length > 500) return json({ error: "地點最多 160 字；連結最多 500 字。" }, 400);
      let safeUrl = null;
      if (eventUrl) {
        try { const parsed = new URL(eventUrl); if (!["https:","http:"].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error(); safeUrl = parsed.href; }
        catch { return json({ error: "活動連結必須是有效的 HTTP 或 HTTPS 網址。" }, 400); }
      }
      const timestamp = nowISO();
      const statements = [
        env.DB.prepare("INSERT INTO calendar_events(title,description,event_date,start_time,end_time,all_day,category,location,event_url,created_by_discord_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
          .bind(title,description,eventDate,startTime || null,endTime || null,allDay ? 1 : 0,category,location || null,safeUrl,actor.discord_id,timestamp,timestamp),
        env.DB.prepare(`
          INSERT INTO staff_notifications(recipient_discord_id,type,title,body,target_tab,entity_id,actor_discord_id,created_at)
          SELECT discord_id,'calendar_event_created','新增團隊行事曆活動',?,'calendar',last_insert_rowid(),?,?
          FROM staff st WHERE st.status='active' AND st.discord_id<>?
            AND EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(st.role_ids_json) THEN st.role_ids_json ELSE '[]' END) r JOIN role_permissions p ON p.role_id=r.value WHERE p.permission='calendar.view' AND p.granted=1)
          ORDER BY st.discord_id LIMIT 500
        `).bind(title + " · " + eventDate,actor.discord_id,timestamp,actor.discord_id),
        auditStatement(env,actor.discord_id,"calendar_event_created",null,JSON.stringify({title:title.slice(0,120),eventDate,category}))
      ];
      const results = await runAtomic(env,statements);
      return json({ok:true,id:Number(results?.[0]?.meta?.last_row_id || 0)},201);
    }
    const calendarRoute = url.pathname.match(/^\/api\/calendar\/(\d+)(?:\/(rsvp))?$/);
    if (calendarRoute && request.method === "POST" && calendarRoute[2] === "rsvp") {
      if (!hasPermission(permissions, "calendar.view")) return json({ error: "沒有查看團隊行事曆的權限" }, 403);
      const id = Number(calendarRoute[1]);
      if (!Number.isSafeInteger(id) || id < 1) return json({ error: "行事曆項目編號不正確。" }, 400);
      const event = await env.DB.prepare("SELECT id,title,event_date FROM calendar_events WHERE id=?").bind(id).first();
      if (!event) return json({ error: "找不到該行事曆項目。" }, 404);
      let data;
      try { data = await request.json(); } catch { return json({ error: "提交資料格式不正確" }, 400); }
      const status = String(data?.status || "");
      if (!["attending","maybe","declined"].includes(status)) return json({ error: "請選擇有效的出席回覆。" }, 400);
      const timestamp = nowISO();
      await runAtomic(env,[
        env.DB.prepare("INSERT INTO calendar_rsvps(event_id,discord_id,status,updated_at) VALUES(?,?,?,?) ON CONFLICT(event_id,discord_id) DO UPDATE SET status=excluded.status,updated_at=excluded.updated_at")
          .bind(id,actor.discord_id,status,timestamp),
        auditStatement(env,actor.discord_id,"calendar_rsvp_updated",String(id),JSON.stringify({status,eventDate:event.event_date}))
      ]);
      return json({ok:true,id,status});
    }
    if (calendarRoute && request.method === "PATCH" && !calendarRoute[2]) {
      if (!hasPermission(permissions, "calendar.manage")) return json({ error: "沒有管理團隊行事曆的權限" }, 403);
      const id = Number(calendarRoute[1]);
      if (!Number.isSafeInteger(id) || id < 1) return json({ error: "行事曆項目編號不正確。" }, 400);
      const current = await env.DB.prepare("SELECT id,title FROM calendar_events WHERE id=?").bind(id).first();
      if (!current) return json({ error: "找不到該行事曆項目。" }, 404);
      let data;
      try { data = await request.json(); } catch { return json({ error: "提交資料格式不正確" }, 400); }
      const title = String(data?.title || "").trim();
      const description = String(data?.description || "").trim();
      const eventDate = String(data?.eventDate || "").trim();
      const allDay = data?.allDay === true;
      const startTime = allDay ? "" : String(data?.startTime || "").trim();
      const endTime = allDay ? "" : String(data?.endTime || "").trim();
      const category = String(data?.category || "other");
      const location = String(data?.location || "").trim();
      const eventUrl = String(data?.eventUrl || "").trim();
      if (!title || title.length > 120 || description.length > 2000) return json({ error: "標題不可留空或超過 120 字；說明最多 2,000 字。" }, 400);
      if (!isValidDateOnly(eventDate)) return json({ error: "活動日期格式不正確。" }, 400);
      if ((startTime && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(startTime)) || (endTime && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(endTime)) || (endTime && !startTime) || (startTime && endTime && endTime <= startTime)) return json({ error: "開始及結束時間不正確；結束時間必須晚於開始時間。" }, 400);
      if (!["meeting","event","deadline","other"].includes(category)) return json({ error: "活動類別不正確。" }, 400);
      if (location.length > 160 || eventUrl.length > 500) return json({ error: "地點最多 160 字；連結最多 500 字。" }, 400);
      let safeUrl = null;
      if (eventUrl) {
        try { const parsed = new URL(eventUrl); if (!["https:","http:"].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error(); safeUrl = parsed.href; }
        catch { return json({ error: "活動連結必須是有效的 HTTP 或 HTTPS 網址。" }, 400); }
      }
      const timestamp = nowISO();
      await runAtomic(env,[
        env.DB.prepare("UPDATE calendar_events SET title=?,description=?,event_date=?,start_time=?,end_time=?,all_day=?,category=?,location=?,event_url=?,updated_at=? WHERE id=?")
          .bind(title,description,eventDate,startTime || null,endTime || null,allDay ? 1 : 0,category,location || null,safeUrl,timestamp,id),
        auditStatement(env,actor.discord_id,"calendar_event_edited",String(id),JSON.stringify({title:title.slice(0,120),eventDate,category}))
      ]);
      return json({ok:true,id});
    }
    if (calendarRoute && request.method === "DELETE" && !calendarRoute[2]) {
      if (!hasPermission(permissions, "calendar.manage")) return json({ error: "沒有管理團隊行事曆的權限" }, 403);
      const id = Number(calendarRoute[1]);
      if (!Number.isSafeInteger(id) || id < 1) return json({ error: "行事曆項目編號不正確。" }, 400);
      const current = await env.DB.prepare("SELECT id,title FROM calendar_events WHERE id=?").bind(id).first();
      if (!current) return json({ error: "找不到該行事曆項目。" }, 404);
      await runAtomic(env,[
        env.DB.prepare("DELETE FROM calendar_events WHERE id=?").bind(id),
        auditStatement(env,actor.discord_id,"calendar_event_deleted",String(id),JSON.stringify({title:current.title}))
      ]);
      return json({ok:true,id});
    }

    // 團隊任務：全體獲授權工作人員可查看；建立、狀態更新及刪除分別受獨立權限及擁有權限制。
    if (url.pathname === "/api/tasks" && request.method === "GET") {
      if (!hasPermission(permissions, "tasks.view")) return json({ error: "沒有查看團隊任務的權限" }, 403);
      const [tasks, staffRows] = await Promise.all([
        env.DB.prepare(`
          SELECT t.id,t.title,t.description,t.assignee_discord_id,t.status,t.due_date,
                 t.created_by_discord_id,t.created_at,t.updated_at,
                 COALESCE(a.nickname,a.global_name,a.username,t.assignee_discord_id) AS assignee_name,
                 COALESCE(c.nickname,c.global_name,c.username,t.created_by_discord_id) AS creator_name
          FROM team_tasks t
          LEFT JOIN staff a ON a.discord_id=t.assignee_discord_id
          LEFT JOIN staff c ON c.discord_id=t.created_by_discord_id
          ORDER BY CASE t.status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END,
                   CASE WHEN t.due_date IS NULL THEN 1 ELSE 0 END,t.due_date ASC,t.updated_at DESC
          LIMIT 300
        `).all(),
        env.DB.prepare("SELECT discord_id,username,global_name,nickname FROM staff WHERE status='active' ORDER BY COALESCE(nickname,global_name,username) COLLATE NOCASE LIMIT 300").all()
      ]);
      return json({ tasks: tasks.results || [], staff: staffRows.results || [] }, 200, { "cache-control": "private, no-store" });
    }
    if (url.pathname === "/api/tasks" && request.method === "POST") {
      if (!hasPermission(permissions, "tasks.create")) return json({ error: "沒有建立團隊任務的權限" }, 403);
      let data;
      try { data = await request.json(); } catch { return json({ error: "提交資料格式不正確" }, 400); }
      const title = String(data?.title || "").trim();
      const description = String(data?.description || "").trim();
      const assignee = String(data?.assigneeDiscordId || "").trim();
      const dueDate = String(data?.dueDate || "").trim();
      if (!title || title.length > 120 || description.length > 1000) return json({ error: "任務標題不可留空或超過 120 字，說明最多 1,000 字" }, 400);
      if (assignee && !/^\d{17,20}$/.test(assignee)) return json({ error: "負責人資料不正確" }, 400);
      if (dueDate && (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || !Number.isFinite(Date.parse(dueDate + "T00:00:00Z")) || new Date(dueDate + "T00:00:00Z").toISOString().slice(0,10) !== dueDate)) return json({ error: "截止日期格式不正確" }, 400);
      if (assignee) {
        const assignedStaff = await env.DB.prepare("SELECT discord_id FROM staff WHERE discord_id=? AND status='active'").bind(assignee).first();
        if (!assignedStaff) return json({ error: "找不到在職的指定負責人" }, 404);
      }
      const timestamp = nowISO();
      const statements = [
        env.DB.prepare("INSERT INTO team_tasks(title,description,assignee_discord_id,status,due_date,created_by_discord_id,created_at,updated_at) VALUES(?,?,?,'open',?,?,?,?)")
          .bind(title,description,assignee || null,dueDate || null,actor.discord_id,timestamp,timestamp)
      ];
      if (assignee && assignee !== actor.discord_id) {
        statements.push(env.DB.prepare(`
          INSERT INTO staff_notifications(recipient_discord_id,type,title,body,target_tab,entity_id,actor_discord_id,created_at)
          SELECT ?, 'task_assigned', '你收到一項新任務', ?, 'tasks', last_insert_rowid(), ?, ?
          WHERE EXISTS (
            SELECT 1 FROM staff st
            WHERE st.discord_id=? AND st.status='active'
              AND EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(st.role_ids_json) THEN st.role_ids_json ELSE '[]' END) r JOIN role_permissions p ON p.role_id=r.value WHERE p.permission='tasks.view' AND p.granted=1)
          )
        `).bind(assignee,title,actor.discord_id,timestamp,assignee));
      }
      statements.push(auditStatement(env,actor.discord_id,"team_task_created",assignee || null,JSON.stringify({title:title.slice(0,120),dueDate:dueDate || null})));
      const results = await runAtomic(env,statements);
      const taskId = Number(results?.[0]?.meta?.last_row_id || 0);
      return json({ok:true,id:taskId},201);
    }
    const taskRoute = url.pathname.match(/^\/api\/tasks\/(\d+)$/);
    if (taskRoute && request.method === "PATCH") {
      if (!hasPermission(permissions, "tasks.view")) return json({ error: "沒有查看團隊任務的權限" }, 403);
      const taskId = Number(taskRoute[1]);
      if (!Number.isSafeInteger(taskId) || taskId < 1) return json({ error: "任務編號不正確" }, 400);
      let data;
      try { data = await request.json(); } catch { return json({ error: "提交資料格式不正確" }, 400); }
      if (!["open","in_progress","completed"].includes(data?.status)) return json({ error: "任務狀態不正確" }, 400);
      const task = await env.DB.prepare("SELECT id,title,assignee_discord_id,created_by_discord_id,status FROM team_tasks WHERE id=?").bind(taskId).first();
      if (!task) return json({ error: "找不到該任務" }, 404);
      if (!hasPermission(permissions,"tasks.manage") && task.assignee_discord_id !== actor.discord_id && task.created_by_discord_id !== actor.discord_id) {
        return json({ error: "只有任務負責人、建立者或具管理權限的人員可以更新狀態" }, 403);
      }
      const timestamp = nowISO();
      const statements = [
        env.DB.prepare("UPDATE team_tasks SET status=?,updated_at=? WHERE id=?").bind(data.status,timestamp,taskId),
        auditStatement(env,actor.discord_id,"team_task_status_updated",task.assignee_discord_id,JSON.stringify({taskId,from:task.status,to:data.status}))
      ];
      if (task.status !== data.status) {
        const recipients = [...new Set([task.assignee_discord_id,task.created_by_discord_id].filter(id => id && id !== actor.discord_id))];
        for (const recipient of recipients) {
          statements.push(env.DB.prepare(`
            INSERT INTO staff_notifications(recipient_discord_id,type,title,body,target_tab,entity_id,actor_discord_id,created_at)
            SELECT ?, 'task_status', '你負責的任務有更新', ?, 'tasks', ?, ?, ?
            WHERE EXISTS (
              SELECT 1 FROM staff st
              WHERE st.discord_id=? AND st.status='active'
                AND EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(st.role_ids_json) THEN st.role_ids_json ELSE '[]' END) r JOIN role_permissions p ON p.role_id=r.value WHERE p.permission='tasks.view' AND p.granted=1)
            )
          `).bind(recipient,task.title + " · " + data.status,taskId,actor.discord_id,timestamp,recipient));
        }
      }
      await runAtomic(env,statements);
      return json({ok:true,id:taskId,status:data.status});
    }
    if (taskRoute && request.method === "DELETE") {
      if (!hasPermission(permissions, "tasks.manage")) return json({ error: "沒有管理團隊任務的權限" }, 403);
      const taskId = Number(taskRoute[1]);
      if (!Number.isSafeInteger(taskId) || taskId < 1) return json({ error: "任務編號不正確" }, 400);
      const task = await env.DB.prepare("SELECT id,title,assignee_discord_id FROM team_tasks WHERE id=?").bind(taskId).first();
      if (!task) return json({ error: "找不到該任務" }, 404);
      await runAtomic(env,[
        env.DB.prepare("DELETE FROM team_tasks WHERE id=?").bind(taskId),
        auditStatement(env,actor.discord_id,"team_task_deleted",task.assignee_discord_id,JSON.stringify({taskId,title:task.title}))
      ]);
      return json({ok:true,id:taskId});
    }

    // 工作人員交流論壇：初次載入最近 100 則；輪詢可用 afterId 只取得新增訊息。
    if (url.pathname === "/api/forum/messages" && request.method === "GET") {
      if (!hasPermission(permissions, "forum.view")) return json({ error: "沒有查看論壇的權限" }, 403);
      const afterIdParam = url.searchParams.get("afterId");
      const afterId = afterIdParam === null ? null : Number(afterIdParam);
      if (afterIdParam !== null && (!/^(0|[1-9]\d*)$/.test(afterIdParam) || !Number.isSafeInteger(afterId) || afterId < 0)) {
        return json({ error: "論壇增量游標不正確" }, 400);
      }
      const rows = afterId === null
        ? await env.DB.prepare(`
            SELECT m.id, m.author_discord_id, m.content, m.created_at, m.updated_at,
                   s.username, s.global_name, s.nickname, s.avatar, s.role_ids_json
            FROM forum_messages m
            LEFT JOIN staff s ON s.discord_id=m.author_discord_id
            ORDER BY m.id DESC LIMIT 100
          `).all()
        : await env.DB.prepare(`
            SELECT m.id, m.author_discord_id, m.content, m.created_at, m.updated_at,
                   s.username, s.global_name, s.nickname, s.avatar, s.role_ids_json
            FROM forum_messages m
            LEFT JOIN staff s ON s.discord_id=m.author_discord_id
            WHERE m.id > ?
            ORDER BY m.id ASC LIMIT 100
          `).bind(afterId).all();
      const resultRows = rows.results || [];
      const messages = (afterId === null ? resultRows.reverse() : resultRows).map(message => ({
        ...message,
        roleIds: parseRoleIds({ role_ids_json: message.role_ids_json })
      }));
      return json({ messages, ...(afterId === null ? { roles: getCachedDiscordRoleMetadata(env) } : {}) });
    }

    if (url.pathname === "/api/forum/messages" && request.method === "POST") {
      if (!hasPermission(permissions, "forum.create")) return json({ error: "沒有在論壇發言的權限" }, 403);
      let data;
      try { data = await request.json(); } catch { return json({ error: "提交資料格式不正確" }, 400); }
      const content = typeof data?.content === "string" ? data.content.trim() : "";
      if (!content || content.length > 2000) return json({ error: "訊息不可留空或超過 2,000 字。" }, 400);
      const timestamp = nowISO();
      const results = await runAtomic(env, [
        env.DB.prepare("INSERT INTO forum_messages(author_discord_id,content,created_at) VALUES(?,?,?)").bind(actor.discord_id, content, timestamp),
        auditStatement(env, actor.discord_id, "forum_message_created", null, JSON.stringify({ length: content.length }))
      ]);
      return json({ ok: true, id: Number(results?.[0]?.meta?.last_row_id || 0) }, 201);
    }

    const forumMessageRoute = url.pathname.match(/^\/api\/forum\/messages\/(\d+)$/);
    if (forumMessageRoute && ["PATCH", "DELETE"].includes(request.method)) {
      const messageId = Number(forumMessageRoute[1]);
      if (!Number.isSafeInteger(messageId) || messageId <= 0) return json({ error: "訊息編號不正確" }, 400);
      const current = await env.DB.prepare("SELECT id, author_discord_id, content FROM forum_messages WHERE id=?").bind(messageId).first();
      if (!current) return json({ error: "找不到論壇訊息" }, 404);
      const isOwner = current.author_discord_id === actor.discord_id;
      const canModerate = hasPermission(permissions, "forum.moderate");
      if (request.method === "PATCH") {
        if (!(canModerate || (isOwner && hasPermission(permissions, "forum.edit")))) return json({ error: "沒有修改這則訊息的權限" }, 403);
        let data;
        try { data = await request.json(); } catch { return json({ error: "提交資料格式不正確" }, 400); }
        const content = typeof data?.content === "string" ? data.content.trim() : "";
        if (!content || content.length > 2000) return json({ error: "訊息不可留空或超過 2,000 字。" }, 400);
        const timestamp = nowISO();
        const results = await runAtomic(env, [
          env.DB.prepare("UPDATE forum_messages SET content=?,updated_at=?,updated_by=? WHERE id=? AND content=?").bind(content, timestamp, actor.discord_id, messageId, current.content),
          env.DB.prepare(`INSERT INTO audit_logs(actor_discord_id,action,target_discord_id,details,created_at)
            SELECT ?, 'forum_message_edited', ?, ?, ? WHERE changes()=1`).bind(actor.discord_id, String(messageId), JSON.stringify({ oldLength: current.content.length, newLength: content.length }), timestamp)
        ]);
        if (Number(results?.[0]?.meta?.changes || 0) !== 1) return json({ error: "訊息已被其他操作更新，請重新整理。" }, 409);
        return json({ ok: true });
      }
      if (!(canModerate || (isOwner && hasPermission(permissions, "forum.delete")))) return json({ error: "沒有刪除這則訊息的權限" }, 403);
      const timestamp = nowISO();
      const results = await runAtomic(env, [
        env.DB.prepare("DELETE FROM forum_messages WHERE id=?").bind(messageId),
        env.DB.prepare(`INSERT INTO audit_logs(actor_discord_id,action,target_discord_id,details,created_at)
          SELECT ?, 'forum_message_deleted', ?, ?, ? WHERE changes()=1`).bind(
            actor.discord_id, String(messageId),
            JSON.stringify({ authorDiscordId: current.author_discord_id, deletedAt: timestamp }), timestamp
          )
      ]);
      if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
        return json({ error: "訊息已被其他操作刪除，請重新整理。" }, 409);
      }
      return json({ ok: true });
    }

    // 手動同步只啟動／推進一頁；其餘頁面由定時工作繼續處理
    if (url.pathname === "/api/staff/sync" && request.method === "POST") {
      if (!hasPermission(permissions, "permissions.manage")) {
        return json({ error: "只有營運方可以同步工作人員名冊" }, 403);
      }
      const result = await syncDiscordStaffPage(env);
      await audit(env, actor.discord_id, "staff_sync_page", null, JSON.stringify(result));
      return json({ ok: true, sync: result });
    }

    // 職員名單
    if (
      url.pathname === "/api/staff" &&
      request.method === "GET"
    ) {
      if (!hasPermission(permissions, "staff.view")) {
        return json({ error: "沒有查看職員名單的權限" }, 403);
      }

      const [rows, syncState] = await Promise.all([
        env.DB.prepare(`
          SELECT s.*,
            COALESCE((
              SELECT SUM(c.points)
              FROM contributions c
              WHERE c.status='active' AND c.staff_discord_id=s.discord_id
            ), 0) AS contribution_total
          FROM staff s
          WHERE s.status='active'
          ORDER BY s.rank DESC, s.username COLLATE NOCASE
        `).all(),
        env.DB.prepare(
          "SELECT status, last_sync_at, members_processed, lease_expires_at, last_error FROM staff_sync_state WHERE id='guild'"
        ).first()
      ]);
      // 名冊先用現有角色中繼資料／設定回退值回應，避免冷快取時等待 Discord API。
      // 與貢獻列表相同，角色顏色在背景刷新；不影響名冊資料及權限判斷。
      const roleMetadata = getCachedDiscordRoleMetadata(env);
      if (ctx?.waitUntil) {
        ctx.waitUntil(getDiscordRoleMetadata(env).catch(() => roleMetadata));
      }

      const isOps = hasPermission(permissions, "permissions.manage");
      return json({
        roles: roleMetadata,
        staff: (rows.results || []).map(row => {
          const item = publicStaff(row);
          const isSelf = item.discordId === actor.discord_id;
          item.presenceHidden = !!row.presence_hidden;
          if (item.presenceHidden && !isSelf) item.presenceStatus = null;
          if (!isOps) item.presenceHidden = false;
          return item;
        }),
        sync: isOps
          ? (syncState || { status: "idle", last_sync_at: null, members_processed: 0 })
          : (syncState ? { status: syncState.status, last_sync_at: syncState.last_sync_at, members_processed: syncState.members_processed, lease_expires_at: syncState.lease_expires_at } : { status: "idle", last_sync_at: null, members_processed: 0 }),
        viewerCanManage: hasPermission(permissions, "contributions.create")
      });
    }

    // 隱身設定：只有營運方可修改；在線／離線狀態不提供任何手動修改 API
    const presenceRoute = url.pathname.match(/^\/api\/staff\/(\d{17,20})\/presence$/);
    if (presenceRoute && request.method === "PATCH") {
      const targetId = presenceRoute[1];
      if (!hasPermission(permissions, "permissions.manage")) {
        return json({ error: "只有營運方可以修改隱身設定" }, 403);
      }
      let data;
      try { data = await request.json(); }
      catch { return json({ error: "提交資料格式不正確" }, 400); }
      if (typeof data?.hidden !== "boolean") {
        return json({ error: "只接受隱身設定，不接受在線／離線狀態修改" }, 400);
      }
      const target = await env.DB.prepare(
        "SELECT discord_id, presence_status FROM staff WHERE discord_id=? AND status='active'"
      ).bind(targetId).first();
      if (!target) return json({ error: "找不到在職工作人員" }, 404);
      const changedAt = nowISO();
      const results = await runAtomic(env, [
        env.DB.prepare(
          "UPDATE staff SET presence_hidden=?, presence_updated_at=? WHERE discord_id=? AND status='active'"
        ).bind(data.hidden ? 1 : 0, changedAt, targetId),
        env.DB.prepare(`
          INSERT INTO audit_logs(actor_discord_id,action,target_discord_id,details,created_at)
          SELECT ?, 'staff_presence_visibility_changed', ?, ?, ? WHERE changes()=1
        `).bind(actor.discord_id, targetId, JSON.stringify({ hidden: data.hidden }), changedAt)
      ]);
      if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
        return json({ error: "工作人員狀態已變更，請重新整理後再試。" }, 409);
      }
      return json({ ok: true, hidden: data.hidden, presenceStatus: target.presence_status || "offline", updatedAt: changedAt });
    }

    // 營運方專屬：分類日誌；日期範圍以 UTC+8 解讀。
    if (url.pathname === "/api/ops/logs" && request.method === "GET") {
      if (!hasPermission(permissions, "permissions.manage")) return json({ error: "只有營運方可以查看後台日誌" }, 403);
      const q=String(url.searchParams.get("q")||"").trim().slice(0,100),discordId=String(url.searchParams.get("discordId")||"").trim().slice(0,100),eventType=String(url.searchParams.get("eventType")||"").trim().slice(0,80);
      const from=String(url.searchParams.get("from")||"").trim(),to=String(url.searchParams.get("to")||"").trim(),sort=url.searchParams.get("sort")==="asc"?"ASC":"DESC";
      const validDate=value=>{
        if(!value)return true;
        if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
        const stamp=Date.parse(value+"T00:00:00+08:00");
        return Number.isFinite(stamp)&&new Date(stamp+8*60*60*1000).toISOString().slice(0,10)===value;
      };
      if(!validDate(from)||!validDate(to)||(from&&to&&from>to))return json({error:"日期範圍不正確，請輸入真實存在的日期"},400);
      if(from&&to&&Date.parse(to+"T00:00:00+08:00")-Date.parse(from+"T00:00:00+08:00")>366*86400000)return json({error:"單次查詢日期範圍不可超過 366 日"},400);
      const qLike="%"+q+"%",idLike="%"+discordId+"%",dateFrom=from?new Date(Date.parse(from+"T00:00:00+08:00")).toISOString():"",dateTo=to?new Date(Date.parse(to+"T00:00:00+08:00")+86400000).toISOString():"";
      const pageFor=key=>{
        const raw=url.searchParams.get(key+"Page");
        if(raw===null||raw==="")return 1;
        if(!/^\d{1,6}$/.test(raw))return null;
        const page=Number(raw);
        return Number.isSafeInteger(page)&&page>=1?Math.min(10000,page):null;
      };
      const pages={visitors:pageFor("visitors"),users:pageFor("users"),logins:pageFor("logins"),activities:pageFor("activities"),audits:pageFor("audits"),security:pageFor("security")};
      if(Object.values(pages).some(page=>page===null))return json({error:"日誌頁碼必須是正整數"},400);
      const limit=50,offsets=Object.fromEntries(Object.entries(pages).map(([key,page])=>[key,(page-1)*limit]));
      const visitorSql=kind=>`
        SELECT COUNT(*) OVER() AS total_count,substr(v.visitor_key_hash,-8) AS visitor_key_hint,COUNT(*) AS visit_count,MIN(v.created_at) AS first_seen_at,MAX(v.created_at) AS last_seen_at,
          GROUP_CONCAT(DISTINCT v.path) AS paths,
          (SELECT v2.user_agent FROM site_visit_logs v2 WHERE v2.visitor_key_hash=v.visitor_key_hash ORDER BY v2.id DESC LIMIT 1) AS user_agent,
          (SELECT v2.actor_discord_id FROM site_visit_logs v2 WHERE v2.visitor_key_hash=v.visitor_key_hash AND v2.actor_discord_id IS NOT NULL ORDER BY v2.id DESC LIMIT 1) AS discord_id,
          (SELECT st.username FROM site_visit_logs v2 LEFT JOIN staff st ON st.discord_id=v2.actor_discord_id WHERE v2.visitor_key_hash=v.visitor_key_hash AND v2.actor_discord_id IS NOT NULL ORDER BY v2.id DESC LIMIT 1) AS discord_username,
          (SELECT st.global_name FROM site_visit_logs v2 LEFT JOIN staff st ON st.discord_id=v2.actor_discord_id WHERE v2.visitor_key_hash=v.visitor_key_hash AND v2.actor_discord_id IS NOT NULL ORDER BY v2.id DESC LIMIT 1) AS display_name,
          GROUP_CONCAT(DISTINCT CASE WHEN v.actor_discord_id IS NOT NULL THEN v.actor_discord_id END) AS linked_discord_ids
        FROM site_visit_logs v LEFT JOIN staff s ON s.discord_id=v.actor_discord_id
        WHERE (?='' OR v.created_at>=?) AND (?='' OR v.created_at<?) AND (?='' OR v.actor_discord_id LIKE ?)
          AND (?='' OR s.username LIKE ? OR s.global_name LIKE ? OR s.nickname LIKE ? OR v.path LIKE ? OR v.actor_discord_id LIKE ? OR v.user_agent LIKE ?)
        GROUP BY v.visitor_key_hash HAVING COUNT(DISTINCT v.actor_discord_id) ${kind}
        ORDER BY MAX(v.id) ${sort} LIMIT ? OFFSET ?`;
      const common=[dateFrom,dateFrom,dateTo,dateTo,discordId,idLike,q,qLike,qLike,qLike,qLike,qLike,qLike];
      const activitySql=condition=>env.DB.prepare(`
        SELECT COUNT(*) OVER() AS total_count,l.id,l.actor_discord_id,l.event_type,l.method,l.route,l.status_code,l.details,l.created_at,
          s.username AS actor_username,s.global_name AS actor_global_name,s.nickname AS actor_nickname
        FROM system_activity_logs l LEFT JOIN staff s ON s.discord_id=l.actor_discord_id
        WHERE ${condition} AND (?='' OR l.created_at>=?) AND (?='' OR l.created_at<?) AND (?='' OR l.actor_discord_id LIKE ?) AND (?='' OR l.event_type=?)
          AND (?='' OR s.username LIKE ? OR s.global_name LIKE ? OR s.nickname LIKE ? OR l.route LIKE ? OR l.actor_discord_id LIKE ? OR l.details LIKE ?)
        ORDER BY l.id ${sort} LIMIT ? OFFSET ?`);
      const activityArgs=[dateFrom,dateFrom,dateTo,dateTo,discordId,idLike,eventType,eventType,q,qLike,qLike,qLike,qLike,qLike,qLike];
      // 六類日誌均為唯讀查詢；使用 D1 batch 將多次網絡往返合併為一次，同時保留各分類獨立分頁。
      const [visitors,users,logins,activities,audits,security]=await env.DB.batch([
        env.DB.prepare(visitorSql("=0")).bind(...common,limit,offsets.visitors),
        env.DB.prepare(visitorSql(">0")).bind(...common,limit,offsets.users),
        activitySql("l.event_type IN ('login_success','login_denied','login_requested','login_callback','logout')").bind(...activityArgs,limit,offsets.logins),
        activitySql("l.event_type NOT IN ('login_success','login_denied','login_requested','login_callback','logout','access_denied','rate_limited','server_error','request_rejected')").bind(...activityArgs,limit,offsets.activities),
        env.DB.prepare(`
          SELECT COUNT(*) OVER() AS total_count,a.id,a.actor_discord_id,a.action,a.target_discord_id,a.details,a.created_at,
            actor.username AS actor_username,actor.global_name AS actor_global_name,actor.nickname AS actor_nickname,
            target.username AS target_username,target.global_name AS target_global_name,target.nickname AS target_nickname
          FROM audit_logs a LEFT JOIN staff actor ON actor.discord_id=a.actor_discord_id LEFT JOIN staff target ON target.discord_id=a.target_discord_id
          WHERE (?='' OR a.created_at>=?) AND (?='' OR a.created_at<?) AND (?='' OR a.actor_discord_id LIKE ? OR a.target_discord_id LIKE ?)
            AND (?='' OR a.action=?) AND (?='' OR actor.username LIKE ? OR actor.global_name LIKE ? OR actor.nickname LIKE ? OR target.username LIKE ? OR target.global_name LIKE ? OR target.nickname LIKE ? OR a.details LIKE ?)
          ORDER BY a.id ${sort} LIMIT ? OFFSET ?
        `).bind(dateFrom,dateFrom,dateTo,dateTo,discordId,idLike,idLike,eventType,eventType,q,qLike,qLike,qLike,qLike,qLike,qLike,qLike,limit,offsets.audits),
        activitySql("l.event_type IN ('access_denied','rate_limited','server_error','request_rejected')").bind(...activityArgs,limit,offsets.security)
      ]);
      const total=rows=>Number(rows.results?.[0]?.total_count||0);
      return json({pages,limit,sort:sort.toLowerCase(),filters:{q,discordId,eventType,from,to},visitors:visitors.results||[],users:users.results||[],logins:logins.results||[],activities:activities.results||[],audits:audits.results||[],security:security.results||[],totals:{visitors:total(visitors),users:total(users),logins:total(logins),activities:total(activities),audits:total(audits),security:total(security)}});
    }

    // 安全監察統計只在營運方展開監察面板時讀取，避免每次載入六類日誌都額外執行聚合查詢。
    if (url.pathname === "/api/ops/logs/monitoring" && request.method === "GET") {
      if (!hasPermission(permissions, "permissions.manage")) return json({ error: "只有營運方可以查看安全監察" }, 403);
      const alertSince = new Date(Date.now() - 15 * 60 * 1000).toISOString();
      const daySince = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const [alertRows, dayRows] = await Promise.all([
        env.DB.prepare(`
          SELECT event_type,route,COUNT(*) AS event_count,
            MIN(created_at) AS first_seen_at,MAX(created_at) AS last_seen_at
          FROM system_activity_logs
          WHERE created_at>=?
            AND event_type IN ('login_denied','access_denied','rate_limited','server_error','request_rejected')
          GROUP BY event_type,route
          HAVING COUNT(*) >= CASE event_type
            WHEN 'server_error' THEN 3
            WHEN 'rate_limited' THEN 3
            WHEN 'access_denied' THEN 5
            WHEN 'login_denied' THEN 5
            WHEN 'request_rejected' THEN 10
            ELSE 999 END
          ORDER BY event_count DESC,last_seen_at DESC
          LIMIT 20
        `).bind(alertSince).all(),
        env.DB.prepare(`
          SELECT event_type,COUNT(*) AS event_count
          FROM system_activity_logs WHERE created_at>=?
          GROUP BY event_type ORDER BY event_count DESC
        `).bind(daySince).all()
      ]);
      const alerts = (alertRows.results || []).map(row => ({
        eventType: row.event_type, route: row.route, eventCount: Number(row.event_count || 0),
        firstSeenAt: row.first_seen_at, lastSeenAt: row.last_seen_at,
        severity: row.event_type === "server_error" ? "high" : ["access_denied", "rate_limited"].includes(row.event_type) ? "medium" : "low"
      }));
      const last24h = Object.fromEntries((dayRows.results || []).map(row => [row.event_type, Number(row.event_count || 0)]));
      return json({ monitoring: { windowMinutes: 15, alerts, last24h } });
    }
    if (url.pathname === "/api/ops/logs/export" && request.method === "GET") {
      if (!hasPermission(permissions, "permissions.manage")) return json({ error: "只有營運方可以匯出後台日誌" }, 403);
      const from=String(url.searchParams.get("from")||""), to=String(url.searchParams.get("to")||"");
      const discordId=String(url.searchParams.get("discordId")||"").trim().slice(0,100);
      const eventType=String(url.searchParams.get("eventType")||"").trim().slice(0,80);
      const q=String(url.searchParams.get("q")||"").trim().slice(0,100);
      const validDate=value=>{
        if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
        const stamp=Date.parse(value+"T00:00:00+08:00");
        return Number.isFinite(stamp)&&new Date(stamp+8*60*60*1000).toISOString().slice(0,10)===value;
      };
      if(!from||!to||!validDate(from)||!validDate(to)||from>to) return json({error:"匯出前必須提供真實存在的開始及結束日期"},400);
      if(Date.parse(to+"T00:00:00+08:00")+86400000-Date.parse(from+"T00:00:00+08:00")>31*86400000) return json({error:"單次匯出日期範圍不可超過 31 日"},400);
      const dateFrom=new Date(Date.parse(from+"T00:00:00+08:00")).toISOString(),dateTo=new Date(Date.parse(to+"T00:00:00+08:00")+86400000).toISOString();
      const idLike="%"+discordId+"%",qLike="%"+q+"%";
      const rows=await env.DB.prepare(`
        SELECT a.id,a.actor_discord_id,a.action,a.target_discord_id,a.details,a.created_at,
               actor.username AS actor_username,actor.global_name AS actor_global_name,
               target.username AS target_username,target.global_name AS target_global_name
        FROM audit_logs a LEFT JOIN staff actor ON actor.discord_id=a.actor_discord_id
        LEFT JOIN staff target ON target.discord_id=a.target_discord_id
        WHERE a.created_at>=? AND a.created_at<?
          AND (?='' OR a.actor_discord_id LIKE ? OR a.target_discord_id LIKE ?)
          AND (?='' OR a.action=?) AND (?='' OR actor.username LIKE ? OR actor.global_name LIKE ? OR target.username LIKE ? OR target.global_name LIKE ? OR a.details LIKE ?)
        ORDER BY a.id DESC LIMIT 5001
      `).bind(dateFrom,dateTo,discordId,idLike,idLike,eventType,eventType,q,qLike,qLike,qLike,qLike,qLike).all();
      if((rows.results||[]).length>5000) return json({error:"符合條件的紀錄超過 5,000 筆，請縮小日期或篩選範圍"},413);
      const cell=value=>{
        let text=String(value??"").replace(/"/g,'""').replace(/\r?\n/g," ");
        // 防止公式前置空白或控制字元繞過 CSV 匯出保護。
        if (/^[\u0000-\u0020\u007f-\u009f\uFEFF]*[=+@\-]/u.test(text)) text="'"+text;
        return '"'+text+'"';
      };
      const data=[["紀錄編號","時間","操作者 Discord ID","操作者名稱","操作類型","目標 Discord ID","目標名稱","操作詳情"],...(rows.results||[]).map(r=>[r.id,new Date(Date.parse(r.created_at)+8*60*60*1000).toISOString().slice(0,16).replace("T"," • ")+" • UTC+8",r.actor_discord_id,r.actor_global_name||r.actor_username,r.action,r.target_discord_id,r.target_global_name||r.target_username,r.details])];
      const csv="\uFEFF"+data.map(row=>row.map(cell).join(",")).join("\r\n");
      return new Response(csv,{status:200,headers:{"content-type":"text/csv; charset=utf-8","content-disposition":'attachment; filename="staff-hub-audit-logs.csv"',"cache-control":"no-store"}});
    }
    // 貢獻紀錄：讀取
    // 所有已登入的在職工作人員均可查看
    if (
      url.pathname === "/api/contributions" &&
      request.method === "GET"
    ) {
      if (!hasPermission(permissions, "contributions.view")) {
        return json({ error: "沒有查看貢獻紀錄的權限" }, 403);
      }

      const requestedPage = Number(url.searchParams.get("page") || 1);
      const page = Number.isSafeInteger(requestedPage) && requestedPage > 0
        ? Math.min(requestedPage, 100000)
        : 1;
      const pageSize = 30;
      const offset = (page - 1) * pageSize;
      const query = String(url.searchParams.get("q") || "").trim().slice(0, 100);
      const status = ["all", "active", "returned"].includes(url.searchParams.get("status"))
        ? url.searchParams.get("status")
        : "all";
      const requestedCategory = String(url.searchParams.get("category") || "").trim().slice(0, 40);
      const category = requestedCategory === "all" ? "" : requestedCategory;
      const where = [];
      const values = [];
      if (status !== "all") {
        where.push("c.status=?");
        values.push(status);
      }
      if (category) {
        where.push("c.category=?");
        values.push(category);
      }
      if (query) {
        const like = "%" + query + "%";
        where.push("(CAST(c.id AS TEXT) LIKE ? OR c.category LIKE ? OR c.description LIKE ? OR c.staff_discord_id LIKE ? OR s.username LIKE ? OR s.global_name LIKE ? OR s.nickname LIKE ?)");
        values.push(like, like, like, like, like, like, like);
      }
      const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
      const countJoinSql = query ? "LEFT JOIN staff s ON s.discord_id = c.staff_discord_id" : "";
      // 角色顏色只屬於展示中繼資料，不應阻塞貢獻紀錄列表。
      // 先使用現有快取／設定回退值回應，再於背景刷新 Discord 角色顏色。
      // Window count 讓正常分頁只需一次 D1 查詢；超出最後一頁時才執行總數回退查詢。
      const rows = await env.DB.prepare(`
        SELECT COUNT(*) OVER() AS _total_count,c.*, s.username, s.global_name, s.nickname,
               EXISTS (SELECT 1 FROM contribution_reviews own_review
                       WHERE own_review.contribution_id=c.id AND own_review.reviewer_discord_id=?) AS reviewed_by_me,
               rb.username AS returner_username,
               rb.global_name AS returner_global_name,
               rb.nickname AS returner_nickname,
               rb.role_title AS returner_role_title,
               rb.role_ids_json AS returner_role_ids_json
        FROM contributions c
        LEFT JOIN staff s ON s.discord_id = c.staff_discord_id
        LEFT JOIN staff rb ON rb.discord_id = c.returned_by
        ${whereSql}
        ORDER BY c.created_at DESC, c.id DESC
        LIMIT ? OFFSET ?
      `).bind(actor.discord_id, ...values, pageSize, offset).all();
      const roleMetadata = getCachedDiscordRoleMetadata(env);
      if (ctx?.waitUntil) {
        ctx.waitUntil(getDiscordRoleMetadata(env).catch(() => roleMetadata));
      }
      let total = Number(rows.results?.[0]?._total_count || 0);
      if (!rows.results?.length && page > 1) {
        const count = await env.DB.prepare(`
          SELECT COUNT(*) AS total
          FROM contributions c
          ${countJoinSql}
          ${whereSql}
        `).bind(...values).first();
        total = Number(count?.total || 0);
      }
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const currentPage = Math.min(page, totalPages);
      const contributionRows = currentPage === page ? rows : await env.DB.prepare(`
        SELECT c.*, s.username, s.global_name, s.nickname,
               EXISTS (SELECT 1 FROM contribution_reviews own_review
                       WHERE own_review.contribution_id=c.id AND own_review.reviewer_discord_id=?) AS reviewed_by_me,
               rb.username AS returner_username,
               rb.global_name AS returner_global_name,
               rb.nickname AS returner_nickname,
               rb.role_title AS returner_role_title,
               rb.role_ids_json AS returner_role_ids_json
        FROM contributions c
        LEFT JOIN staff s ON s.discord_id = c.staff_discord_id
        LEFT JOIN staff rb ON rb.discord_id = c.returned_by
        ${whereSql}
        ORDER BY c.created_at DESC, c.id DESC
        LIMIT ? OFFSET ?
      `).bind(actor.discord_id, ...values, pageSize, (currentPage - 1) * pageSize).all();

      const contributions = contributionRows.results || [];
      // 審核及修改歷史改為按需載入，避免每次列表請求都掃描本頁所有附屬紀錄。
      return json({
        contributions: contributions.map(({ _total_count, ...row }) => ({
          ...row,
          returnerRoleIds: parseRoleIds({ role_ids_json: row.returner_role_ids_json })
        })),
        roles: roleMetadata,
        pagination: { page: currentPage, pageSize, total, totalPages }
      });
    }

    // 貢獻紀錄：新增
    if (
      url.pathname === "/api/contributions" &&
      request.method === "POST"
    ) {
      if (!hasPermission(permissions, "contributions.create")) {
        return json({ error: "沒有新增貢獻紀錄的權限" }, 403);
      }

      let data;
      try {
        data = await request.json();
      } catch {
        return json({ error: "提交資料格式不正確" }, 400);
      }

      if (!data || typeof data !== "object" || Array.isArray(data)) {
        return json({ error: "提交資料格式不正確" }, 400);
      }

      const target = String(data.staffDiscordId || "");
      const category = String(data.category || "").trim().slice(0, 40);
      const description = String(data.description || "").trim().slice(0, 1000);
      const points = Number(data.points);

      if (
        !/^\d{17,20}$/.test(target) ||
        !category ||
        !description ||
        !Number.isInteger(points) ||
        points === 0 ||
        points < -100 ||
        points > 100
      ) {
        return json({
          error: "請檢查輸入內容；分數需介乎 -100 至 100。"
        }, 400);
      }

      const exists = await env.DB.prepare(`
        SELECT discord_id FROM staff
        WHERE discord_id=? AND status='active'
      `).bind(target).first();

      if (!exists) {
        return json({ error: "找不到該工作人員" }, 404);
      }

      const createdAt = nowISO();
      const results = await runAtomic(env, [
        env.DB.prepare(`
          INSERT INTO contributions(
            staff_discord_id, category, description, points,
            created_by, created_at, status
          ) VALUES(?,?,?,?,?,?, 'active')
        `).bind(target, category, description, points, actor.discord_id, createdAt),
        auditStatement(env, actor.discord_id, "contribution_created", target,
          JSON.stringify({ category, points }))
      ]);

      const insertedId = results?.[0]?.meta?.last_row_id;
      return json({ ok: true, id: insertedId || null });
    }

    // 貢獻紀錄：修改
    const contributionMatch = url.pathname.match(/^\/api\/contributions\/(\d+)$/);

    if (contributionMatch && request.method === "GET") {
      if (!hasPermission(permissions, "contributions.view")) {
        return json({ error: "沒有查看貢獻紀錄的權限" }, 403);
      }
      const id = Number(contributionMatch[1]);
      if (!Number.isSafeInteger(id) || id <= 0) {
        return json({ error: "貢獻紀錄編號不正確" }, 400);
      }
      const exists = await env.DB.prepare(
        "SELECT id FROM contributions WHERE id=?"
      ).bind(id).first();
      if (!exists) return json({ error: "找不到貢獻紀錄" }, 404);

      const [reviewResult, historyResult] = await Promise.all([
        env.DB.prepare(`
          SELECT r.*, s.username AS reviewer_username,
                 s.global_name AS reviewer_global_name,
                 s.nickname AS reviewer_nickname,
                 s.role_title AS reviewer_role_title,
                 s.role_ids_json AS reviewer_role_ids_json
          FROM contribution_reviews r
          LEFT JOIN staff s ON s.discord_id = r.reviewer_discord_id
          WHERE r.contribution_id=?
          ORDER BY r.created_at ASC, r.id ASC
        `).bind(id).all(),
        env.DB.prepare(`
          SELECT h.*, s.username AS actor_username, s.global_name AS actor_global_name,
                 s.nickname AS actor_nickname
          FROM contribution_history h
          LEFT JOIN staff s ON s.discord_id = h.actor_discord_id
          WHERE h.contribution_id=?
          ORDER BY h.created_at ASC, h.id ASC
        `).bind(id).all()
      ]);
      return json({
        reviews: (reviewResult.results || []).map(review => ({
          ...review,
          reviewerRoleIds: parseRoleIds({ role_ids_json: review.reviewer_role_ids_json })
        })),
        history: historyResult.results || []
      });
    }

    if (contributionMatch && request.method === "PATCH") {
      if (!hasPermission(permissions, "contributions.edit")) {
        return json({ error: "沒有修改貢獻紀錄的權限" }, 403);
      }

      const id = Number(contributionMatch[1]);
      if (!Number.isSafeInteger(id) || id <= 0) {
        return json({ error: "貢獻紀錄編號不正確" }, 400);
      }

      let data;
      try {
        data = await request.json();
      } catch {
        return json({ error: "提交資料格式不正確" }, 400);
      }

      if (!data || typeof data !== "object" || Array.isArray(data)) {
        return json({ error: "提交資料格式不正確" }, 400);
      }

      const current = await env.DB.prepare(`
        SELECT * FROM contributions WHERE id=?
      `).bind(id).first();

      if (!current) {
        return json({ error: "找不到貢獻紀錄" }, 404);
      }
      if (current.status !== "active") {
        return json({ error: "已回退的紀錄不能修改" }, 409);
      }

      const category = String(data.category ?? current.category).trim().slice(0, 40);
      const description = String(data.description ?? current.description).trim().slice(0, 1000);
      const points = Number(data.points ?? current.points);
      const target = String(data.staffDiscordId ?? current.staff_discord_id);

      if (
        !category || !description ||
        !Number.isInteger(points) || points === 0 || points < -100 || points > 100 ||
        !/^\d{17,20}$/.test(target)
      ) {
        return json({ error: "請檢查輸入內容；分數需介乎 -100 至 100。" }, 400);
      }

      const targetExists = await env.DB.prepare(`
        SELECT discord_id FROM staff
        WHERE discord_id=? AND status='active'
      `).bind(target).first();

      if (!targetExists) {
        return json({ error: "找不到該工作人員" }, 404);
      }

      const oldValue = {
        staff_discord_id: current.staff_discord_id,
        category: current.category,
        description: current.description,
        points: current.points
      };
      const newValue = {
        staff_discord_id: target,
        category,
        description,
        points
      };
      const timestamp = nowISO();

      const results = await runAtomic(env, [
        env.DB.prepare(`
          UPDATE contributions
          SET staff_discord_id=?, category=?, description=?, points=?,
              updated_at=?, updated_by=?
          WHERE id=? AND status='active' AND updated_at IS ?
            AND staff_discord_id=? AND category=? AND description=? AND points=?
        `).bind(
          target, category, description, points, timestamp, actor.discord_id, id,
          current.updated_at ?? null, current.staff_discord_id, current.category,
          current.description, current.points
        ),
        env.DB.prepare(`
          INSERT INTO contribution_history(
            contribution_id, actor_discord_id, old_value, new_value, created_at
          )
          SELECT ?, ?, ?, ?, ? WHERE changes()=1
        `).bind(id, actor.discord_id, JSON.stringify(oldValue), JSON.stringify(newValue), timestamp),
        env.DB.prepare(`
          INSERT INTO audit_logs(actor_discord_id,action,target_discord_id,details,created_at)
          SELECT ?, 'contribution_edited', ?, ?, ? WHERE changes()=1
        `).bind(actor.discord_id, target, JSON.stringify({ id, oldValue, newValue }), timestamp)
      ]);

      if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
        return json({ error: "貢獻紀錄已被其他操作更新，請重新整理後再試" }, 409);
      }
      return json({ ok: true });
    }

    // 貢獻紀錄：同意／異議審核
    const reviewMatch = url.pathname.match(/^\/api\/contributions\/(\d+)\/review$/);

    if (reviewMatch && request.method === "POST") {
      if (!hasPermission(permissions, "contributions.review")) {
        return json({ error: "沒有審核貢獻紀錄的權限" }, 403);
      }

      const id = Number(reviewMatch[1]);
      if (!Number.isSafeInteger(id) || id <= 0) {
        return json({ error: "貢獻紀錄編號不正確" }, 400);
      }

      let data;
      try {
        data = await request.json();
      } catch {
        return json({ error: "提交資料格式不正確" }, 400);
      }

      if (!data || typeof data !== "object" || Array.isArray(data)) {
        return json({ error: "提交資料格式不正確" }, 400);
      }

      const decision = String(data.decision || "");
      const reason = String(data.reason || "").trim().slice(0, 1000);

      if (!["agree", "object"].includes(decision)) {
        return json({ error: "審核決定必須是同意或異議" }, 400);
      }
      if (decision === "object" && !reason) {
        return json({ error: "提出異議必須填寫理由" }, 400);
      }

      const contribution = await env.DB.prepare(`
        SELECT id, status FROM contributions WHERE id=?
      `).bind(id).first();

      if (!contribution) {
        return json({ error: "找不到貢獻紀錄" }, 404);
      }
      if (contribution.status !== "active") {
        return json({ error: "已回退的紀錄不能審核" }, 409);
      }

      const timestamp = nowISO();
      const results = await runAtomic(env, [
        env.DB.prepare(`
          INSERT INTO contribution_reviews(
            contribution_id, reviewer_discord_id, decision, reason, created_at
          )
          SELECT ?, ?, ?, ?, ?
          WHERE EXISTS (
            SELECT 1 FROM contributions WHERE id=? AND status='active'
          )
          AND NOT EXISTS (
            SELECT 1 FROM contribution_reviews
            WHERE contribution_id=? AND reviewer_discord_id=?
          )
        `).bind(id, actor.discord_id, decision, reason, timestamp, id, id, actor.discord_id),
        env.DB.prepare(`
          INSERT INTO audit_logs(actor_discord_id,action,target_discord_id,details,created_at)
          SELECT ?, 'contribution_reviewed', ?, ?, ? WHERE changes()=1
        `).bind(actor.discord_id, String(id), JSON.stringify({ decision, reason }), timestamp)
      ]);

      if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
        return json({ error: "你已審核過這筆紀錄，或紀錄狀態已改變。" }, 409);
      }
      return json({ ok: true });
    }

    // 貢獻紀錄：回退及作廢
    const returnMatch = url.pathname.match(/^\/api\/contributions\/(\d+)\/return$/);

    if (returnMatch && request.method === "POST") {
      if (!hasPermission(permissions, "contributions.return")) {
        return json({ error: "沒有回退貢獻紀錄的權限" }, 403);
      }

      const id = Number(returnMatch[1]);
      if (!Number.isSafeInteger(id) || id <= 0) {
        return json({ error: "貢獻紀錄編號不正確" }, 400);
      }

      let data;
      try {
        data = await request.json();
      } catch {
        return json({ error: "提交資料格式不正確" }, 400);
      }

      if (!data || typeof data !== "object" || Array.isArray(data)) {
        return json({ error: "提交資料格式不正確" }, 400);
      }

      const reason = String(data.reason || "").trim().slice(0, 1000);
      if (!reason) {
        return json({ error: "回退必須填寫原因" }, 400);
      }

      const current = await env.DB.prepare(`
        SELECT id, staff_discord_id, status FROM contributions WHERE id=?
      `).bind(id).first();

      if (!current) {
        return json({ error: "找不到貢獻紀錄" }, 404);
      }
      if (current.status !== "active") {
        return json({ error: "這筆紀錄已經回退" }, 409);
      }

      const timestamp = nowISO();
      const results = await runAtomic(env, [
        env.DB.prepare(`
          UPDATE contributions
          SET status='returned', returned_at=?, returned_by=?, return_reason=?
          WHERE id=? AND status='active'
        `).bind(timestamp, actor.discord_id, reason, id),
        env.DB.prepare(`
          INSERT INTO audit_logs(actor_discord_id,action,target_discord_id,details,created_at)
          SELECT ?, 'contribution_returned', ?, ?, ? WHERE changes()=1
        `).bind(actor.discord_id, current.staff_discord_id, JSON.stringify({ id, reason }), timestamp)
      ]);

      if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
        return json({ error: "貢獻紀錄已被其他操作更新，請重新整理後再試" }, 409);
      }
      return json({ ok: true, status: "returned" });
    }

    // 貢獻紀錄：永久刪除
    if (contributionMatch && request.method === "DELETE") {
      if (!hasPermission(permissions, "contributions.delete")) {
        return json({ error: "沒有永久刪除貢獻紀錄的權限" }, 403);
      }

      const id = Number(contributionMatch[1]);
      if (!Number.isSafeInteger(id) || id <= 0) {
        return json({ error: "貢獻紀錄編號不正確" }, 400);
      }

      const current = await env.DB.prepare(`
        SELECT id, staff_discord_id, category, description, points
        FROM contributions WHERE id=?
      `).bind(id).first();

      if (!current) {
        return json({ error: "找不到貢獻紀錄" }, 404);
      }

      // 先刪除附屬資料，再刪除主紀錄；只有主紀錄確實刪除才寫入審計。
      const results = await runAtomic(env, [
        env.DB.prepare("DELETE FROM contribution_reviews WHERE contribution_id=?").bind(id),
        env.DB.prepare("DELETE FROM contribution_history WHERE contribution_id=?").bind(id),
        env.DB.prepare("DELETE FROM contributions WHERE id=?").bind(id),
        env.DB.prepare(`
          INSERT INTO audit_logs(actor_discord_id,action,target_discord_id,details,created_at)
          SELECT ?, 'contribution_deleted', ?, ?, ? WHERE changes()=1
        `).bind(actor.discord_id, current.staff_discord_id, JSON.stringify(current), nowISO())
      ]);

      if (Number(results?.[2]?.meta?.changes || 0) !== 1) {
        return json({ error: "貢獻紀錄已被其他操作刪除，請重新整理後再試" }, 409);
      }
      return json({ ok: true });
    }

    // ===== 投票 API =====

    // 投票列表：搜尋、狀態篩選及伺服器端分頁
    if (url.pathname === "/api/polls" && request.method === "GET") {
      if (!hasPermission(permissions, "polls.view")) return json({ error: "沒有查看投票的權限" }, 403);
      const requestedPage = Number(url.searchParams.get("page") || 1);
      const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 100000) : 1;
      const pageSize = 20;
      const offset = (page - 1) * pageSize;
      const query = String(url.searchParams.get("q") || "").trim().slice(0, 100);
      const requestedStatus = String(url.searchParams.get("status") || "all");
      const status = ["all", "draft", "open", "closed", "cancelled"].includes(requestedStatus) ? requestedStatus : "all";
      const where = ["p.is_deleted=0"];
      const values = [];
      if (status !== "all") { where.push("p.status=?"); values.push(status); }
      if (query) {
        const like = "%" + query + "%";
        where.push("(CAST(p.id AS TEXT) LIKE ? OR p.title LIKE ? OR p.description LIKE ? OR p.created_by LIKE ?)");
        values.push(like, like, like, like);
      }
      const whereSql = where.join(" AND ");
      // 正常頁面以 window count 同時取得列表及符合條件的總數，避免每次載入都額外執行 COUNT(*)。
      let rows = await env.DB.prepare(`
        SELECT p.*,
          (SELECT COUNT(*) FROM votes v WHERE v.poll_id=p.id) AS total_votes,
          COUNT(*) OVER() AS _total_count
        FROM polls p WHERE ${whereSql}
        ORDER BY p.created_at DESC, p.id DESC LIMIT ? OFFSET ?
      `).bind(...values, pageSize, offset).all();
      let total = Number(rows.results?.[0]?._total_count || 0);

      // 只有請求頁數超出範圍、導致當頁沒有資料時，才補做 COUNT(*) 以計算最後一頁。
      if (!rows.results?.length && page > 1) {
        const count = await env.DB.prepare(
          `SELECT COUNT(*) AS total FROM polls p WHERE ${whereSql}`
        ).bind(...values).first();
        total = Number(count?.total || 0);
      }
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const currentPage = Math.min(page, totalPages);
      if (currentPage !== page && total > 0) {
        rows = await env.DB.prepare(`
          SELECT p.*,
            (SELECT COUNT(*) FROM votes v WHERE v.poll_id=p.id) AS total_votes,
            COUNT(*) OVER() AS _total_count
          FROM polls p WHERE ${whereSql}
          ORDER BY p.created_at DESC, p.id DESC LIMIT ? OFFSET ?
        `).bind(...values, pageSize, (currentPage - 1) * pageSize).all();
      }
      const polls = (rows.results || []).map(({ _total_count, ...poll }) => poll);
      return json({ polls, pagination: { page: currentPage, pageSize, total, totalPages } });
    }

    // 建立投票
    if (url.pathname === "/api/polls" && request.method === "POST") {
      if (!hasPermission(permissions, "polls.create")) {
        return json({ error: "沒有建立投票的權限" }, 403);
      }
      let data;
      try {
        data = await request.json();
      } catch {
        return json({ error: "提交資料格式不正確" }, 400);
      }

      if (!data || typeof data !== "object" || Array.isArray(data)) {
        return json({ error: "提交資料格式不正確" }, 400);
      }

      const title = String(data.title || "").trim();
      const description = String(data.description || "").trim();
      const options = data.options;

      if (!title || title.length > 120 || description.length > 1000 ||
          !Array.isArray(options) || options.length < 2 || options.length > 10) {
        return json({ error: "標題、描述或選項數量不符合要求" }, 400);
      }

      const cleanOptions = options.map(value =>
        typeof value === "string" ? value.trim() : ""
      );

      if (cleanOptions.some(value => !value || value.length > 100) ||
          new Set(cleanOptions.map(value => value.toLowerCase())).size !== cleanOptions.length) {
        return json({ error: "選項不可空白、超過 100 字或重複" }, 400);
      }

      const startsAtInput = data.startsAt || null;
      const endsAtInput = data.endsAt || null;

      if (
        (startsAtInput !== null &&
          (typeof startsAtInput !== "string" ||
           !Number.isFinite(Date.parse(startsAtInput)))) ||
        (endsAtInput !== null &&
          (typeof endsAtInput !== "string" ||
           !Number.isFinite(Date.parse(endsAtInput)))) ||
        (startsAtInput && endsAtInput &&
          Date.parse(endsAtInput) <= Date.parse(startsAtInput))
      ) {
        return json({ error: "投票開始及結束時間不正確" }, 400);
      }

      const startsAt = startsAtInput
        ? new Date(Date.parse(startsAtInput)).toISOString()
        : null;

      const endsAt = endsAtInput
        ? new Date(Date.parse(endsAtInput)).toISOString()
        : null;

      const createdAt = nowISO();
      const pollIdentity = "MAX(id) FROM polls WHERE created_by=? AND created_at=? AND title=?";
      const statements = [
        env.DB.prepare(`
          INSERT INTO polls (
            title, description, status, created_by,
            starts_at, ends_at, created_at, updated_at
          )
          VALUES (?, ?, 'draft', ?, ?, ?, ?, ?)
        `).bind(
          title, description || null, actor.discord_id,
          startsAt, endsAt, createdAt, createdAt
        ),
        ...cleanOptions.map(option => env.DB.prepare(`
          INSERT INTO poll_options (poll_id, option_text)
          SELECT id, ? FROM polls
          WHERE id=(SELECT ${pollIdentity})
        `).bind(option, actor.discord_id, createdAt, title)),
        env.DB.prepare(`
          INSERT INTO audit_logs(actor_discord_id,action,target_discord_id,details,created_at)
          SELECT ?, 'poll_created', CAST(id AS TEXT),
                 json_object('pollId', id, 'title', ?, 'optionCount', ?), ?
          FROM polls WHERE id=(SELECT ${pollIdentity})
        `).bind(actor.discord_id, title, cleanOptions.length, createdAt, actor.discord_id, createdAt, title)
      ];
      const results = await runAtomic(env, statements);
      const pollId = results?.[0]?.meta?.last_row_id;
      if (!pollId) throw new Error("Could not retrieve created poll ID");
      if (results.slice(1, -1).some(result => Number(result?.meta?.changes || 0) !== 1) ||
          Number(results[results.length - 1]?.meta?.changes || 0) !== 1) {
        throw new Error("投票及選項未能完整建立，交易已回滾");
      }

      return json({ ok: true, pollId }, 201);
    }

    // 投票詳情、投票及管理
    const pollRoute = url.pathname.match(/^\/api\/polls\/(\d+)(?:\/(vote))?$/);

    if (pollRoute) {
      const pollId = Number(pollRoute[1]);
      const isVoteRoute = pollRoute[2] === "vote";

      if (!Number.isSafeInteger(pollId) || pollId <= 0) {
        return json({ error: "投票編號不正確" }, 400);
      }

      // 刪除投票（只有營運方）
      if (!isVoteRoute && request.method === "DELETE") {
        if (!hasPermission(permissions, "polls.delete")) {
          return json({ error: "沒有刪除投票的權限" }, 403);
        }

        const poll = await env.DB.prepare(
          "SELECT * FROM polls WHERE id=? AND is_deleted=0"
        ).bind(pollId).first();

        if (!poll) {
          return json({ error: "找不到該投票" }, 404);
        }

        const deletedAt = nowISO();
        const results = await runAtomic(env, [
          env.DB.prepare(`
            UPDATE polls
            SET is_deleted=1, deleted_at=?, deleted_by=?
            WHERE id=? AND is_deleted=0
          `).bind(deletedAt, actor.discord_id, pollId),
          env.DB.prepare(`
            INSERT INTO audit_logs(actor_discord_id,action,target_discord_id,details,created_at)
            SELECT ?, 'poll_deleted', NULL, ?, ?
            WHERE changes()=1 AND EXISTS (
              SELECT 1 FROM polls
              WHERE id=? AND is_deleted=1 AND deleted_by=? AND deleted_at=?
            )
          `).bind(
            actor.discord_id, JSON.stringify({ pollId, title: poll.title }), deletedAt,
            pollId, actor.discord_id, deletedAt
          )
        ]);

        if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
          return json({ error: "投票已被其他操作刪除，請重新整理" }, 409);
        }

        return json({ ok: true });
      }

      // 提交投票
      if (isVoteRoute && request.method === "POST") {
        if (!hasPermission(permissions, "polls.vote")) return json({ error: "沒有參與投票的權限" }, 403);
        let data;
        try {
          data = await request.json();
        } catch {
          return json({ error: "提交資料格式不正確" }, 400);
        }

        const optionId = Number(data?.optionId);
        if (!Number.isSafeInteger(optionId) || optionId <= 0) {
          return json({ error: "請選擇有效的投票選項" }, 400);
        }

        const poll = await env.DB.prepare(
          "SELECT * FROM polls WHERE id=? AND is_deleted=0"
        ).bind(pollId).first();

        if (!poll) return json({ error: "找不到該投票" }, 404);
        if (poll.status !== "open") {
          return json({ error: "這項投票目前沒有開放" }, 409);
        }

        const now = nowISO();
        if ((poll.starts_at && poll.starts_at > now) ||
            (poll.ends_at && poll.ends_at <= now)) {
          return json({ error: "目前不在投票時間內" }, 409);
        }

        const option = await env.DB.prepare(`
          SELECT id FROM poll_options WHERE id=? AND poll_id=?
        `).bind(optionId, pollId).first();

        if (!option) {
          return json({ error: "選項不屬於這項投票" }, 400);
        }

        const results = await runAtomic(env, [
          env.DB.prepare(`
            INSERT OR IGNORE INTO votes (
              poll_id, option_id, voter_discord_id, created_at
            )
            SELECT ?, ?, ?, ?
            WHERE EXISTS (
              SELECT 1 FROM polls
              WHERE id=? AND status='open' AND is_deleted=0
                AND (starts_at IS NULL OR starts_at<=?)
                AND (ends_at IS NULL OR ends_at>?)
            )
            AND EXISTS (
              SELECT 1 FROM poll_options WHERE id=? AND poll_id=?
            )
          `).bind(
            pollId, optionId, actor.discord_id, now,
            pollId, now, now, optionId, pollId
          ),
          env.DB.prepare(`
            INSERT INTO audit_logs(actor_discord_id,action,target_discord_id,details,created_at)
            SELECT ?, 'poll_voted', NULL, ?, ?
            WHERE changes()=1 AND EXISTS (
              SELECT 1 FROM votes
              WHERE poll_id=? AND option_id=? AND voter_discord_id=? AND created_at=?
            )
          `).bind(
            actor.discord_id, JSON.stringify({ pollId }), now,
            pollId, optionId, actor.discord_id, now
          )
        ]);

        if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
          const existing = await env.DB.prepare(`
            SELECT id FROM votes
            WHERE poll_id=? AND voter_discord_id=?
          `).bind(pollId, actor.discord_id).first();

          if (existing) {
            return json({ error: "你已經投過票，不能重複投票" }, 409);
          }
          return json({ error: "投票已關閉或不再接受投票" }, 409);
        }

        if (Number(results?.[1]?.meta?.changes || 0) !== 1) {
          throw new Error("投票已記錄但審計未能完成，交易已回滾");
        }

        return json({ ok: true });
      }

      // 查看投票詳情及結果
      if (!isVoteRoute && request.method === "GET") {
        if (!hasPermission(permissions, "polls.view")) return json({ error: "沒有查看投票的權限" }, 403);
        // 單一 LEFT JOIN 查詢同時取得投票主資料、選項票數及本人選擇，避免兩次序列 D1 往返。
        const detailRows = await env.DB.prepare(`
          SELECT p.*,
                 o.id AS option_id,
                 o.option_text,
                 COUNT(v.id) AS votes,
                 MAX(CASE WHEN v.voter_discord_id=? THEN v.option_id END) AS my_vote_option_id
          FROM polls p
          LEFT JOIN poll_options o ON o.poll_id=p.id
          LEFT JOIN votes v ON v.option_id=o.id AND v.poll_id=p.id
          WHERE p.id=? AND p.is_deleted=0
          GROUP BY p.id, o.id, o.option_text
          ORDER BY o.id
        `).bind(actor.discord_id, pollId).all();

        const rows = detailRows.results || [];
        if (!rows.length) return json({ error: "找不到該投票" }, 404);

        const { option_id, option_text, votes, my_vote_option_id, ...poll } = rows[0];
        const options = rows
          .filter(row => row.option_id !== null && row.option_id !== undefined)
          .map(row => ({
            id: row.option_id,
            option_text: row.option_text,
            votes: Number(row.votes || 0)
          }));
        const totalVotes = options.reduce((sum, option) => sum + option.votes, 0);
        const myVote = rows.find(row =>
          row.my_vote_option_id !== null && row.my_vote_option_id !== undefined
        )?.my_vote_option_id ?? null;

        return json({ poll, options, totalVotes, myVote });
      }

      // 管理投票狀態
      if (!isVoteRoute && request.method === "PATCH") {
        if (!hasPermission(permissions, "polls.manage")) {
          return json({ error: "沒有管理投票的權限" }, 403);
        }

        let data;
        try {
          data = await request.json();
        } catch {
          return json({ error: "提交資料格式不正確" }, 400);
        }

        const nextStatus = data?.status;
        if (!["open", "closed", "cancelled"].includes(nextStatus)) {
          return json({ error: "不支援的投票狀態" }, 400);
        }

        const poll = await env.DB.prepare(
          "SELECT * FROM polls WHERE id=? AND is_deleted=0"
        ).bind(pollId).first();

        if (!poll) return json({ error: "找不到該投票" }, 404);

        const transitions = {
          draft: ["open", "cancelled"],
          open: ["closed", "cancelled"],
          closed: [],
          cancelled: []
        };

        if (!transitions[poll.status]?.includes(nextStatus)) {
          return json({ error: "不允許目前的投票狀態轉換" }, 409);
        }

        if (nextStatus === "open") {
          const count = await env.DB.prepare(
            "SELECT COUNT(*) AS total FROM poll_options WHERE poll_id=?"
          ).bind(pollId).first();

          if (Number(count?.total || 0) < 2) {
            return json({ error: "至少需要兩個選項才能開放投票" }, 400);
          }

          if (poll.ends_at && poll.ends_at <= nowISO()) {
            return json({ error: "投票結束時間已過，不能開放" }, 400);
          }
        }

        const timestamp = nowISO();
        const results = await runAtomic(env, [
          env.DB.prepare(`
            UPDATE polls SET status=?, updated_at=?
            WHERE id=? AND status=? AND is_deleted=0
          `).bind(nextStatus, timestamp, pollId, poll.status),
          env.DB.prepare(`
            INSERT INTO audit_logs(actor_discord_id,action,target_discord_id,details,created_at)
            SELECT ?, 'poll_status_changed', NULL, ?, ?
            WHERE changes()=1 AND EXISTS (
              SELECT 1 FROM polls
              WHERE id=? AND status=? AND updated_at=? AND is_deleted=0
            )
          `).bind(
            actor.discord_id,
            JSON.stringify({ pollId, oldStatus: poll.status, newStatus: nextStatus }),
            timestamp, pollId, nextStatus, timestamp
          )
        ]);

        if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
          return json({ error: "投票狀態已被其他操作更新，請重新整理" }, 409);
        }

        return json({ ok: true, status: nextStatus });
      }
    }


    // ===== 建議及審批 API =====

    // 建立建議
    if (url.pathname === "/api/suggestions" && request.method === "POST") {
      if (!hasPermission(permissions, "suggestions.create")) {
        return json({ error: "沒有提交建議的權限" }, 403);
      }

      let data;
      try {
        data = await request.json();
      } catch {
        return json({ error: "提交資料格式不正確" }, 400);
      }

      const title = typeof data?.title === "string" ? data.title.trim() : "";
      const description = typeof data?.description === "string"
        ? data.description.trim()
        : "";

      if (!title || title.length > 120 ||
          !description || description.length > 3000) {
        return json({ error: "標題或內容不符合要求" }, 400);
      }

      const timestamp = nowISO();
      const results = await runAtomic(env, [
        env.DB.prepare(`
          INSERT INTO suggestions (
            title, description, status, submitted_by, created_at, updated_at
          )
          VALUES (?, ?, 'pending', ?, ?, ?)
        `).bind(title, description, actor.discord_id, timestamp, timestamp),
        env.DB.prepare(`
          INSERT INTO audit_logs(actor_discord_id,action,target_discord_id,details,created_at)
          SELECT ?, 'suggestion_created', CAST(last_insert_rowid() AS TEXT), ?, ?
        `).bind(actor.discord_id, JSON.stringify({ title }), timestamp)
      ]);

      const suggestionId = results?.[0]?.meta?.last_row_id;
      if (!suggestionId) throw new Error("Could not retrieve suggestion ID");

      return json({ ok: true, suggestionId }, 201);
    }

    // 建議列表：搜尋、狀態篩選及伺服器端分頁
    if (url.pathname === "/api/suggestions" && request.method === "GET") {
      const canViewAllSuggestions = hasPermission(permissions, "suggestions.view");
      const canSubmitSuggestions = hasPermission(permissions, "suggestions.create");
      if (!canViewAllSuggestions && !canSubmitSuggestions) return json({ error: "沒有查看建議的權限" }, 403);
      const requestedPage = Number(url.searchParams.get("page") || 1);
      const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 100000) : 1;
      const pageSize = 20;
      const offset = (page - 1) * pageSize;
      const query = String(url.searchParams.get("q") || "").trim().slice(0, 100);
      const requestedStatus = String(url.searchParams.get("status") || "all");
      const status = ["all", "pending", "approved", "rejected", "revision_requested"].includes(requestedStatus) ? requestedStatus : "all";
      const where = ["s.is_deleted=0"];
      const values = [];
      if (!canViewAllSuggestions) { where.push("s.submitted_by=?"); values.push(actor.discord_id); }
      if (status !== "all") { where.push("s.status=?"); values.push(status); }
      if (query) {
        const like = "%" + query + "%";
        where.push("(CAST(s.id AS TEXT) LIKE ? OR s.title LIKE ? OR s.description LIKE ? OR s.submitted_by LIKE ? OR st.username LIKE ? OR st.global_name LIKE ? OR st.nickname LIKE ?)");
        values.push(like, like, like, like, like, like, like);
      }
      const whereSql = where.join(" AND ");
      const joinSql = "LEFT JOIN staff st ON st.discord_id=s.submitted_by";
      const countJoinSql = query ? joinSql : "";
      // 正常頁面以 window count 同時取得列表及總數，省去每次載入額外的 COUNT 查詢。
      const selectPage = pageOffset => env.DB.prepare(`
        SELECT s.*,
          st.username AS submitter_username, st.global_name AS submitter_global_name,
          st.nickname AS submitter_nickname,
          COUNT(*) OVER() AS _total_count
        FROM suggestions s ${joinSql}
        WHERE ${whereSql}
        ORDER BY s.created_at DESC, s.id DESC LIMIT ? OFFSET ?
      `).bind(...values, pageSize, pageOffset).all();
      let rows = await selectPage(offset);
      let total = Number(rows.results?.[0]?._total_count || 0);

      // 只有超出範圍而沒有資料時，才額外 COUNT 並載入最後一頁。
      if (!rows.results?.length && page > 1) {
        const count = await env.DB.prepare(`
          SELECT COUNT(*) AS total FROM suggestions s ${countJoinSql} WHERE ${whereSql}
        `).bind(...values).first();
        total = Number(count?.total || 0);
      }
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const currentPage = Math.min(page, totalPages);
      if (currentPage !== page && total > 0) rows = await selectPage((currentPage - 1) * pageSize);
      const suggestions = (rows.results || []).map(({ _total_count, ...suggestion }) => suggestion);
      return json({ suggestions, pagination: { page: currentPage, pageSize, total, totalPages } });
    }

    const suggestionRoute = url.pathname.match(
      /^\/api\/suggestions\/(\d+)(?:\/(review|revise))?$/
    );

    if (suggestionRoute) {
      const suggestionId = Number(suggestionRoute[1]);
      const action = suggestionRoute[2] || null;

      if (action === "revise" && request.method === "POST" && !hasPermission(permissions, "suggestions.create")) {
        return json({ error: "沒有提交建議的權限" }, 403);
      }

      if (!Number.isSafeInteger(suggestionId) || suggestionId <= 0) {
        return json({ error: "建議編號不正確" }, 400);
      }

      const suggestion = await env.DB.prepare(
        "SELECT * FROM suggestions WHERE id=? AND is_deleted=0"
      ).bind(suggestionId).first();

      if (!suggestion) {
        return json({ error: "找不到該建議" }, 404);
      }

      if (!action && request.method === "GET" && !hasPermission(permissions, "suggestions.view") &&
          (!hasPermission(permissions, "suggestions.create") || suggestion.submitted_by !== actor.discord_id)) {
        return json({ error: "沒有查看這項建議的權限" }, 403);
      }

      // 刪除建議（只有營運方）
      if (!action && request.method === "DELETE") {
        if (!hasPermission(permissions, "suggestions.delete")) {
          return json({ error: "沒有刪除建議的權限" }, 403);
        }

        const deletedAt = nowISO();
        const results = await runAtomic(env, [
          env.DB.prepare(`
            UPDATE suggestions
            SET is_deleted=1, deleted_at=?, deleted_by=?, updated_at=?
            WHERE id=? AND is_deleted=0
          `).bind(deletedAt, actor.discord_id, deletedAt, suggestionId),
          env.DB.prepare(`
            INSERT INTO audit_logs(actor_discord_id,action,target_discord_id,details,created_at)
            SELECT ?, 'suggestion_deleted', ?, ?, ?
            WHERE changes()=1 AND EXISTS (
              SELECT 1 FROM suggestions
              WHERE id=? AND is_deleted=1 AND deleted_by=? AND deleted_at=?
            )
          `).bind(
            actor.discord_id, String(suggestionId), JSON.stringify({ title: suggestion.title }),
            deletedAt, suggestionId, actor.discord_id, deletedAt
          )
        ]);

        if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
          return json({ error: "建議已被其他操作刪除，請重新整理" }, 409);
        }

        return json({ ok: true });
      }

      // 查看建議及審批歷史
      if (!action && request.method === "GET") {
        const reviews = await env.DB.prepare(`
          SELECT r.reviewer_discord_id, r.decision, r.comment, r.created_at,
                 st.username AS reviewer_username,
                 st.global_name AS reviewer_global_name,
                 st.nickname AS reviewer_nickname
          FROM suggestion_reviews r
          LEFT JOIN staff st ON st.discord_id = r.reviewer_discord_id
          WHERE r.suggestion_id=?
          ORDER BY r.created_at ASC, r.id ASC
        `).bind(suggestionId).all();

        return json({
          suggestion,
          reviews: reviews.results || []
        });
      }

      // 提交者按審批意見修改建議
      if (action === "revise" && request.method === "POST") {
        if (suggestion.submitted_by !== actor.discord_id) {
          return json({ error: "只有提交者可以修改這項建議" }, 403);
        }

        if (suggestion.status !== "revision_requested") {
          return json({ error: "這項建議目前不需要修改" }, 409);
        }

        let data;
        try {
          data = await request.json();
        } catch {
          return json({ error: "提交資料格式不正確" }, 400);
        }

        const title = typeof data?.title === "string" ? data.title.trim() : "";
        const description = typeof data?.description === "string"
          ? data.description.trim()
          : "";

        if (!title || title.length > 120 ||
            !description || description.length > 3000) {
          return json({ error: "標題或內容不符合要求" }, 400);
        }

        const timestamp = nowISO();
        const results = await runAtomic(env, [
          env.DB.prepare(`
            UPDATE suggestions
            SET title=?, description=?, status='pending', updated_at=?
            WHERE id=? AND submitted_by=? AND status='revision_requested'
          `).bind(title, description, timestamp, suggestionId, actor.discord_id),
          env.DB.prepare(`
            INSERT INTO audit_logs(actor_discord_id,action,target_discord_id,details,created_at)
            SELECT ?, 'suggestion_revised', ?, ?, ?
            WHERE changes()=1 AND EXISTS (
              SELECT 1 FROM suggestions
              WHERE id=? AND submitted_by=? AND status='pending'
                AND updated_at=? AND title=? AND description=?
            )
          `).bind(
            actor.discord_id, String(suggestionId), JSON.stringify({ title }), timestamp,
            suggestionId, actor.discord_id, timestamp, title, description
          )
        ]);

        if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
          return json({ error: "建議狀態已改變，請重新整理" }, 409);
        }

        return json({ ok: true, status: "pending" });
      }

      // 理事會及營運方審批
      if (action === "review" && request.method === "POST") {
        if (!hasPermission(permissions, "suggestions.review")) {
          return json({ error: "沒有審批建議的權限" }, 403);
        }

        if (suggestion.submitted_by === actor.discord_id) {
          return json({ error: "不能審批自己提交的建議" }, 403);
        }

        if (!["pending", "revision_requested"].includes(suggestion.status)) {
          return json({ error: "這項建議已完成審批" }, 409);
        }

        let data;
        try {
          data = await request.json();
        } catch {
          return json({ error: "提交資料格式不正確" }, 400);
        }

        const decision = data?.decision;
        const comment = typeof data?.comment === "string"
          ? data.comment.trim()
          : "";

        if (!["approved", "rejected", "revision_requested"].includes(decision)) {
          return json({ error: "不支援的審批決定" }, 400);
        }

        if (comment.length > 2000) {
          return json({ error: "審批意見不可超過 2000 字" }, 400);
        }

        const timestamp = nowISO();
        const reviewDetails = JSON.stringify({ decision, comment });
        const results = await runAtomic(env, [
          env.DB.prepare(`
            UPDATE suggestions
            SET status=?, updated_at=?
            WHERE id=? AND status=? AND is_deleted=0
          `).bind(decision, timestamp, suggestionId, suggestion.status),
          env.DB.prepare(`
            INSERT INTO suggestion_reviews (
              suggestion_id, reviewer_discord_id, decision, comment, created_at
            )
            SELECT ?, ?, ?, ?, ?
            WHERE changes()=1 AND EXISTS (
              SELECT 1 FROM suggestions
              WHERE id=? AND status=? AND updated_at=? AND is_deleted=0
            )
          `).bind(
            suggestionId, actor.discord_id, decision, comment || null, timestamp,
            suggestionId, decision, timestamp
          ),
          env.DB.prepare(`
            INSERT INTO audit_logs(actor_discord_id,action,target_discord_id,details,created_at)
            SELECT ?, 'suggestion_reviewed', ?, ?, ?
            WHERE changes()=1 AND EXISTS (
              SELECT 1 FROM suggestion_reviews
              WHERE suggestion_id=? AND reviewer_discord_id=? AND decision=? AND created_at=?
            )
          `).bind(
            actor.discord_id, String(suggestionId), reviewDetails, timestamp,
            suggestionId, actor.discord_id, decision, timestamp
          )
        ]);

        if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
          return json({ error: "建議已被其他人更新，請重新整理" }, 409);
        }

        return json({ ok: true, status: decision });
      }
    }


    return json({ error: "找不到 API 路由" }, 404);
  }

  const assetResponse = await env.ASSETS.fetch(request);
  const assetPath = new URL(request.url).pathname;
  if (request.method === "GET" &&
      ["/", "/index.html", "/privacy.html", "/app.js", "/calendar-export.js", "/calendar.js", "/polls.js", "/time.js", "/privacy.js", "/privacy.css", "/navigation-gestures.js", "/style.css", "/platform-onboarding.html", "/platform-onboarding.js", "/platform-onboarding.css"].includes(assetPath)) {
    const headers = new Headers(assetResponse.headers);
    const isHtmlDocument = ["/", "/index.html", "/privacy.html"].includes(assetPath);
    const requestedVersion = new URL(request.url).searchParams.get("v");
    const isCurrentVersionedAsset = !isHtmlDocument &&
      requestedVersion === String(env.APP_VERSION || "");
    // 只有 URL 版本與 Worker 建置版本完全相同的靜態資產才可 immutable 快取。
    // HTML 與未版本化資產必須重新驗證；API／個人資料仍維持 no-store。
    headers.set("Cache-Control", isCurrentVersionedAsset
      ? "public, max-age=31536000, immutable"
      : "no-cache, must-revalidate");
    headers.delete("Pragma");
    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers
    });
  }
  return assetResponse;
}

export default {
  async fetch(request, env, ctx) {
    const metrics = {
      startedAt: monotonicNow(),
      d1Ms: 0,
      d1Calls: 0,
      d1Statements: 0,
      d1Pending: 0
    };
    requestMetrics.set(request, metrics);
    const timedDatabase = instrumentD1(env.DB, metrics);
    env = new Proxy(env, {
      get(target, property) {
        return property === "DB" ? timedDatabase : Reflect.get(target, property, target);
      }
    });

    let actorId = null;
    try {
      const requestUrl = new URL(request.url);
      // 登出會刪除 Session，故必須在處理登出前保留操作者識別；一般 API
      // 則直接重用 getSession 已驗證的身分，避免額外一次 D1 查詢。
      if (requestUrl.pathname === "/auth/logout") {
        actorId = await getSessionActorIdForLogging(request, env);
      }
      const response = await handle(request, env, ctx);
      actorId = actorId || requestActorIds.get(request) || null;
      const url = new URL(request.url);
      const method = request.method.toUpperCase();
      const isApiRequest = url.pathname.startsWith("/api/") &&
        (url.pathname !== "/api/ops/logs" || response.status >= 400);
      const failedCallback = url.pathname === "/auth/callback" && response.status >= 400;
      // 成功的 GET 是高頻、唯讀的頁面載入／輪詢，不屬於安全事件或操作審計。
      // 只記錄 API 寫入操作、失敗／拒絕請求及登入登出事件，避免每次讀取都產生 D1 寫入。
      const shouldLogActivity =
        (isApiRequest && (response.status >= 400 || method !== "GET")) ||
        url.pathname === "/auth/logout" || failedCallback || url.pathname === "/auth/login";
      if (shouldLogActivity) {
        try {
          const eventType = url.pathname === "/auth/callback"
            ? response.status === 429 ? "rate_limited" : "login_denied"
            : url.pathname === "/auth/login" ? response.status === 429 ? "rate_limited" : "login_requested"
            : url.pathname === "/auth/logout" ? "logout"
            : response.status === 429 ? "rate_limited"
            : response.status === 401 || response.status === 403 ? "access_denied"
            : response.status === 400 || response.status === 404 ? "request_rejected"
            : response.status >= 500 ? "server_error"
            : method === "GET" ? "api_read" : "operation";
          const activityLog = env.DB.prepare(`
            INSERT INTO system_activity_logs(actor_discord_id,event_type,method,route,status_code,details,created_at)
            VALUES(?,?,?,?,?,?,?)
          `).bind(
            actorId, eventType, method, url.pathname, response.status,
            JSON.stringify({ source: "http_request" }), nowISO()
          ).run();
          await scheduleBackgroundWrite(ctx, activityLog, "Activity log write failed");
        } catch (logError) {
          console.error("Activity log write failed:", logError.message);
        }
      }

      const acceptsHtml = (request.headers.get("Accept") || "").includes("text/html");
      if (request.method === "GET" && acceptsHtml &&
          ["/", "/index.html", "/privacy.html"].includes(url.pathname) &&
          response.status < 400) {
        try {
          const cookies = parseCookies(request.headers.get("Cookie") || "");
          const visitorKey = cookies.ng_visitor || crypto.randomUUID();
          const visitorHash = await sha256(visitorKey);
          const visitLog = (async () => {
            const visitorActorId = await getSessionActorIdForLogging(request, env);
            await env.DB.prepare(`
              INSERT INTO site_visit_logs(visitor_key_hash,actor_discord_id,path,user_agent,created_at)
              VALUES(?,?,?,?,?)
            `).bind(
              visitorHash,
              visitorActorId,
              url.pathname,
              (request.headers.get("User-Agent") || "").slice(0, 300),
              nowISO()
            ).run();
          })();
          await scheduleBackgroundWrite(ctx, visitLog, "Site visit log write failed");
          if (!cookies.ng_visitor) {
            const headers = new Headers(response.headers);
            headers.append("Set-Cookie", cookie("ng_visitor", visitorKey, 60 * 60 * 24 * 365, url.protocol === "https:"));
            return withSecurityHeaders(new Response(response.body, { status: response.status, statusText: response.statusText, headers }), request);
          }
        } catch (logError) {
          console.error("Site visit log write failed:", logError.message);
        }
      }
      return withSecurityHeaders(response, request);
    } catch (error) {
      console.error("Staff Hub error:", error);
      try {
        const failedUrl = new URL(request.url);
        if ((failedUrl.pathname.startsWith("/api/") && failedUrl.pathname !== "/api/ops/logs") || ["/auth/login","/auth/callback"].includes(failedUrl.pathname)) {
          const failureLog = env.DB.prepare(`
            INSERT INTO system_activity_logs(actor_discord_id,event_type,method,route,status_code,details,created_at)
            VALUES(?,?,?,?,?,?,?)
          `).bind(
            actorId || requestActorIds.get(request) || null, "server_error", request.method.toUpperCase(), failedUrl.pathname, 500,
            JSON.stringify({ source: "http_request", errorClass: String(error?.name || "Error").slice(0, 80), message: "內部錯誤詳情不向前台日誌公開" }),
            nowISO()
          ).run();
          await scheduleBackgroundWrite(ctx, failureLog, "Server error log write failed");
        }
      } catch (logError) {
        console.error("Server error log write failed:", logError?.message || logError);
      }
      return withSecurityHeaders(json({ error: "伺服器發生錯誤，請稍後重試。" }, 500), request);
    }
  },

  async scheduled(controller, env, ctx) {
    ctx.waitUntil((async () => {
      try {
        const result = await syncDiscordStaffPage(env);
        console.log("Discord staff sync:", JSON.stringify(result));
      } catch (error) {
        console.error("Discord staff sync failed:", error.message);
      }
    })());
  }
};
