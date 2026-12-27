import assert from "node:assert/strict";
import { validateDiscordCategoryChannel } from "../src/platform/discord-channel-validation.js";

const guildId = "456789012345678901";
const categoryId = "567890123456789012";
const botToken = "test-bot-token-with-sufficient-length";

const validFetch = async (url, init) => {
  assert.equal(url, "https://discord.com/api/v10/guilds/" + guildId + "/channels");
  assert.equal(init.redirect, "error");
  return new Response(JSON.stringify([
    { id: categoryId, guild_id: guildId, type: 4 }
  ]), { status: 200 });
};

const valid = await validateDiscordCategoryChannel({
  guildId, channelId: categoryId, botToken, fetchImpl: validFetch
});
assert.equal(valid.ok, true);

const textChannel = await validateDiscordCategoryChannel({
  guildId, channelId: categoryId, botToken,
  fetchImpl: async () => new Response(JSON.stringify([
    { id: categoryId, guild_id: guildId, type: 0 }
  ]), { status: 200 })
});
assert.equal(textChannel.ok, false);
assert.equal(textChannel.reason, "channel_not_category");

const otherGuild = await validateDiscordCategoryChannel({
  guildId, channelId: categoryId, botToken,
  fetchImpl: async () => new Response(JSON.stringify([
    { id: categoryId, guild_id: "678901234567890123", type: 4 }
  ]), { status: 200 })
});
assert.equal(otherGuild.ok, false);
assert.equal(otherGuild.reason, "channel_not_category");

const malformed = await validateDiscordCategoryChannel({
  guildId, channelId: categoryId, botToken,
  fetchImpl: async () => new Response("not-json", { status: 200 })
});
assert.equal(malformed.ok, false);
assert.equal(malformed.reason, "invalid_discord_response");

const forbidden = await validateDiscordCategoryChannel({
  guildId, channelId: categoryId, botToken,
  fetchImpl: async () => new Response("{}", { status: 403 })
});
assert.equal(forbidden.ok, false);
assert.equal(forbidden.reason, "discord_access_denied");

console.log("PASS：支援分類頻道必須是已選 Guild 內的 Discord Category Channel");
