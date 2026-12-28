import test from "node:test";
import assert from "node:assert/strict";
import { checkLegacyCommunityBoundary } from "../src/platform/legacy-community-boundary.js";

const PRIMARY_GUILD = "982514140943896656";
const OTHER_GUILD = "1575467272695451788";

function envFor(rows = {}) {
  const calls = [];
  return {
    calls,
    env: {
      PLATFORM_TENANCY_ENABLED: "true",
      DISCORD_GUILD_ID: PRIMARY_GUILD,
      DB: {
        prepare(sql) {
          return {
            bind(communityId) {
              return {
                async first() {
                  calls.push({ sql, communityId });
                  const row = rows[communityId] || null;
                  return row && (row.status || "active") === "active" ? row : null;
                }
              };
            }
          };
        }
      }
    }
  };
}

function request(cookie = "") {
  return new Request("https://staffhub.example/api/suggestions", {
    headers: cookie ? { Cookie: cookie } : {}
  });
}

test("legacy primary API remains compatible when tenancy is disabled or no tenant is selected", async () => {
  const { env } = envFor();
  env.PLATFORM_TENANCY_ENABLED = "false";
  assert.deepEqual(await checkLegacyCommunityBoundary(request("ng_community=customer"), env), {
    allowed: true,
    reason: "platform_tenancy_disabled"
  });

  env.PLATFORM_TENANCY_ENABLED = "true";
  assert.deepEqual(await checkLegacyCommunityBoundary(request(), env), {
    allowed: true,
    reason: "legacy_primary_compatibility"
  });
});

test("selected primary community can continue using the legacy compatibility API", async () => {
  const { env, calls } = envFor({
    "legacy-main": { discord_guild_id: PRIMARY_GUILD }
  });
  const result = await checkLegacyCommunityBoundary(request("ng_community=legacy-main"), env);
  assert.deepEqual(result, { allowed: true, reason: "selected_primary_community" });
  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /community_id = \? AND status = 'active'/);
});

test("selected non-primary community cannot fall through to legacy global business tables", async () => {
  const { env } = envFor({
    "customer-guild": { discord_guild_id: OTHER_GUILD }
  });
  assert.deepEqual(await checkLegacyCommunityBoundary(request("ng_community=customer-guild"), env), {
    allowed: false,
    reason: "legacy_api_primary_community_only"
  });
});

test("unknown, removed or malformed tenant selections fail closed", async () => {
  const { env } = envFor({
    "removed-community": { discord_guild_id: PRIMARY_GUILD, status: "uninstalled" }
  });
  assert.equal((await checkLegacyCommunityBoundary(request("ng_community=missing"), env)).allowed, false);
  assert.equal((await checkLegacyCommunityBoundary(request("ng_community=removed-community"), env)).allowed, false);
  assert.equal((await checkLegacyCommunityBoundary(request("ng_community=%E0%A4%A"), env)).allowed, false);
  assert.equal((await checkLegacyCommunityBoundary(request("ng_community="), env)).allowed, false);
  assert.equal((await checkLegacyCommunityBoundary(
    request("ng_community=legacy-main; ng_community=customer-guild"), env
  )).allowed, false);
  assert.equal((await checkLegacyCommunityBoundary(
    request("ng_community=legacy-main; ng_community=legacy-main"), env
  )).allowed, false);
});
