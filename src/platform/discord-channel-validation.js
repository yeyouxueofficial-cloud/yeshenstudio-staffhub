const DISCORD_ID = /^\d{17,20}$/;
const REQUEST_TIMEOUT_MS = 8000;

export async function validateDiscordCategoryChannel({
  guildId,
  channelId,
  botToken,
  fetchImpl = fetch
}) {
  if (!DISCORD_ID.test(String(guildId || "")) ||
      !DISCORD_ID.test(String(channelId || "")) ||
      typeof botToken !== "string" || botToken.length < 20 || botToken.length > 4096 ||
      typeof fetchImpl !== "function") {
    return Object.freeze({ ok: false, reason: "invalid_input" });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;
  try {
    response = await fetchImpl(
      "https://discord.com/api/v10/guilds/" + guildId + "/channels",
      {
        method: "GET",
        redirect: "error",
        headers: { Authorization: "Bot " + botToken },
        signal: controller.signal
      }
    );
  } catch {
    return Object.freeze({ ok: false, reason: "discord_network_error" });
  } finally {
    clearTimeout(timeout);
  }

  if (response.status === 429) {
    return Object.freeze({
      ok: false,
      reason: "discord_rate_limited",
      retryAfter: response.headers?.get?.("retry-after") || null
    });
  }
  if (response.status === 401 || response.status === 403) {
    return Object.freeze({ ok: false, reason: "discord_access_denied" });
  }
  if (!response.ok) {
    return Object.freeze({
      ok: false,
      reason: response.status >= 500 ? "discord_unavailable" : "discord_api_error",
      status: response.status
    });
  }

  let channels;
  try {
    channels = await response.json();
  } catch {
    return Object.freeze({ ok: false, reason: "invalid_discord_response" });
  }
  if (!Array.isArray(channels) || channels.length > 500 ||
      !channels.every(channel => channel && typeof channel === "object" &&
        typeof channel.id === "string" && DISCORD_ID.test(channel.id) &&
        Number.isSafeInteger(channel.type))) {
    return Object.freeze({ ok: false, reason: "invalid_discord_response" });
  }

  const matches = channels.filter(channel => channel.id === channelId);
  if (matches.length !== 1 || matches[0].guild_id !== guildId || matches[0].type !== 4) {
    return Object.freeze({ ok: false, reason: "channel_not_category" });
  }
  return Object.freeze({ ok: true, channelId, guildId });
}
