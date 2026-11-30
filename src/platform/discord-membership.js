const DISCORD_ID = /^\d{17,20}$/;
export const DISCORD_GUILD_MEMBER_OAUTH_SCOPE = "guilds.members.read";

/**
 * Verify the signed-in user against one known Discord community using the
 * OAuth2 guilds.members.read scope. The access token is used only for this
 * request and must never be persisted or logged.
 */
export async function fetchOAuthGuildMember({
  accessToken,
  guildId,
  fetchImpl = fetch
}) {
  if (typeof accessToken !== "string" || accessToken.length < 20 || accessToken.length > 4096 ||
      typeof guildId !== "string" || !DISCORD_ID.test(guildId) ||
      typeof fetchImpl !== "function") {
    return Object.freeze({ ok: false, reason: "invalid_input" });
  }

  let response;
  try {
    response = await fetchImpl(
      `https://discord.com/api/v10/users/@me/guilds/${guildId}/member`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
  } catch {
    return Object.freeze({ ok: false, reason: "network_error" });
  }

  if (response.status === 404) {
    return Object.freeze({ ok: false, reason: "not_a_member" });
  }
  if (response.status === 401) {
    return Object.freeze({ ok: false, reason: "invalid_oauth_token" });
  }
  if (response.status === 403) {
    return Object.freeze({ ok: false, reason: "scope_or_access_denied" });
  }
  if (!response.ok) {
    return Object.freeze({
      ok: false,
      reason: "discord_api_error",
      status: response.status,
      retryAfter: response.headers?.get?.("retry-after") || null
    });
  }

  let member;
  try {
    member = await response.json();
  } catch {
    return Object.freeze({ ok: false, reason: "invalid_discord_response" });
  }

  if (!member || typeof member !== "object" || member.pending === true ||
      !Array.isArray(member.roles) ||
      !member.roles.every(roleId => typeof roleId === "string" && DISCORD_ID.test(roleId))) {
    return Object.freeze({
      ok: false,
      reason: member?.pending === true ? "membership_pending" : "invalid_discord_response"
    });
  }

  return Object.freeze({
    ok: true,
    roleIds: Object.freeze([...new Set(member.roles)]),
    nickname: typeof member.nick === "string" ? member.nick : null
  });
}
