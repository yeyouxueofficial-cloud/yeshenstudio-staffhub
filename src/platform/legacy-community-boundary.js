const COMMUNITY_ID = /^[A-Za-z0-9._:-]{1,128}$/;

function selectedCommunityId(request) {
  const header = request.headers.get("Cookie") || "";
  const selected = [];
  for (const part of header.split(";")) {
    const item = part.trim();
    const separator = item.indexOf("=");
    if (separator <= 0 || item.slice(0, separator) !== "ng_community") continue;
    try {
      const value = decodeURIComponent(item.slice(separator + 1));
      selected.push(value);
    } catch {
      return null;
    }
  }
  // Duplicate tenant selectors are ambiguous and must never be resolved by
  // browser/proxy cookie ordering. Treat even identical duplicates as invalid.
  if (selected.length > 1) return null;
  if (selected.length === 0) return "";
  return selected[0] || null;
}

/**
 * The legacy API remains the explicitly configured primary-community surface.
 * Once platform tenancy is enabled, a request carrying a selected tenant cookie
 * must not fall through to legacy global tables for another or unknown tenant.
 * No cookie preserves the existing primary-community compatibility behavior.
 */
export async function checkLegacyCommunityBoundary(request, env) {
  if (env.PLATFORM_TENANCY_ENABLED !== "true") {
    return { allowed: true, reason: "platform_tenancy_disabled" };
  }

  const communityId = selectedCommunityId(request);
  if (communityId === "") return { allowed: true, reason: "legacy_primary_compatibility" };
  if (typeof communityId !== "string" || !COMMUNITY_ID.test(communityId)) {
    return { allowed: false, reason: "invalid_selected_community" };
  }

  const row = await env.DB.prepare(
    "SELECT discord_guild_id FROM communities WHERE community_id = ? AND status = 'active' LIMIT 1"
  ).bind(communityId).first();

  if (!row || typeof row.discord_guild_id !== "string" || !row.discord_guild_id) {
    return { allowed: false, reason: "selected_community_unavailable" };
  }
  if (!env.DISCORD_GUILD_ID || row.discord_guild_id !== env.DISCORD_GUILD_ID) {
    return { allowed: false, reason: "legacy_api_primary_community_only" };
  }

  return { allowed: true, reason: "selected_primary_community" };
}
