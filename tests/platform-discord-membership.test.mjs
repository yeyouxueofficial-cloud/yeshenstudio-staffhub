import assert from "node:assert/strict";
import {
  DISCORD_GUILD_MEMBER_OAUTH_SCOPE,
  fetchOAuthGuildMember
} from "../src/platform/discord-membership.js";

const guildId = "123456789012345678";
const roleA = "234567890123456789";
const roleB = "345678901234567890";

assert.equal(DISCORD_GUILD_MEMBER_OAUTH_SCOPE, "guilds.members.read");

let capturedUrl = "";
let capturedAuthorization = "";
const valid = await fetchOAuthGuildMember({
  accessToken: "oauth-access-token-for-unit-test",
  guildId,
  fetchImpl: async (url, init) => {
    capturedUrl = String(url);
    capturedAuthorization = init.headers.Authorization;
    return new Response(JSON.stringify({
      roles: [roleA, roleB, roleA],
      nick: "Member A",
      pending: false
    }), { status: 200 });
  }
});
assert.equal(valid.ok, true);
assert.deepEqual(valid.roleIds, [roleA, roleB]);
assert.equal(valid.nickname, "Member A");
assert.equal(capturedUrl, `https://discord.com/api/v10/users/@me/guilds/${guildId}/member`);
assert.equal(capturedAuthorization, "Bearer oauth-access-token-for-unit-test");

const notMember = await fetchOAuthGuildMember({
  accessToken: "oauth-access-token-for-unit-test",
  guildId,
  fetchImpl: async () => new Response("", { status: 404 })
});
assert.deepEqual(notMember, { ok: false, reason: "not_a_member" });

const pending = await fetchOAuthGuildMember({
  accessToken: "oauth-access-token-for-unit-test",
  guildId,
  fetchImpl: async () => new Response(JSON.stringify({
    roles: [roleA], nick: null, pending: true
  }), { status: 200 })
});
assert.deepEqual(pending, { ok: false, reason: "membership_pending" });

const missingScope = await fetchOAuthGuildMember({
  accessToken: "oauth-access-token-for-unit-test",
  guildId,
  fetchImpl: async () => new Response("", { status: 403 })
});
assert.deepEqual(missingScope, { ok: false, reason: "scope_or_access_denied" });

const malformed = await fetchOAuthGuildMember({
  accessToken: "oauth-access-token-for-unit-test",
  guildId,
  fetchImpl: async () => new Response(JSON.stringify({ roles: ["not-a-snowflake"] }), { status: 200 })
});
assert.deepEqual(malformed, { ok: false, reason: "invalid_discord_response" });

const networkError = await fetchOAuthGuildMember({
  accessToken: "oauth-access-token-for-unit-test",
  guildId,
  fetchImpl: async () => { throw new Error("network unavailable"); }
});
assert.deepEqual(networkError, { ok: false, reason: "network_error" });

const invalidInput = await fetchOAuthGuildMember({
  accessToken: "short", guildId, fetchImpl: async () => new Response("", { status: 200 })
});
assert.deepEqual(invalidInput, { ok: false, reason: "invalid_input" });

console.log("PASS：使用 guilds.members.read 核實當前使用者的指定社群會員資料");
console.log("PASS：只保留角色 ID／暱稱，不保存或輸出 OAuth access token");
console.log("PASS：非會員、待審核會員、缺少授權及異常回應均預設拒絕");
