import assert from "node:assert/strict";
import test from "node:test";
import {
  createLegacyCommunityContext,
  createResolvedRequestContext
} from "../src/platform/request-context.js";
import {
  authorizePlatformGrant,
  authorizeTenantResource
} from "../src/platform/authorization.js";

const actorId = "123456789012345678";
const sessionId = "session:opaque-123";

test("verified request context requires server-resolved organization, community and session", () => {
  const context = createResolvedRequestContext({
    actorId,
    organizationId: "org-a",
    communityId: "guild-a",
    sessionId,
    permissionVersion: 3
  });
  assert.equal(context.resolution, "verified");
  assert.equal(Object.isFrozen(context), true);
  assert.throws(() => createResolvedRequestContext({
    actorId, organizationId: null, communityId: "guild-a", sessionId
  }), /organization/i);
  assert.throws(() => createResolvedRequestContext({
    actorId, organizationId: "org-a", communityId: "guild-a", sessionId: null
  }), /session/i);
});

test("legacy single-community adapter does not invent organization membership", () => {
  const context = createLegacyCommunityContext({
    actorId,
    configuredGuildId: "234567890123456789"
  });
  assert.equal(context.organizationId, null);
  assert.equal(context.resolution, "legacy-unmapped");
  assert.equal(authorizeTenantResource(context, {
    organizationId: "org-a", communityId: "234567890123456789"
  }), false);
  assert.throws(() => createLegacyCommunityContext({
    actorId, configuredGuildId: "client-selected"
  }), /community/i);
});

test("tenant policy denies cross-organization and cross-community access", () => {
  const context = createResolvedRequestContext({
    actorId, organizationId: "org-a", communityId: "guild-a", sessionId
  });
  assert.equal(authorizeTenantResource(context, {
    organizationId: "org-a", communityId: "guild-a"
  }), true);
  assert.equal(authorizeTenantResource(context, {
    organizationId: "org-b", communityId: "guild-a"
  }), false);
  assert.equal(authorizeTenantResource(context, {
    organizationId: "org-a", communityId: "guild-b"
  }), false);
  assert.equal(authorizeTenantResource(context, {
    organizationId: "org-a"
  }), false);
  assert.equal(authorizeTenantResource(null, {
    organizationId: "org-a", communityId: "guild-a"
  }), false);
});

test("platform exception requires an explicit active actor-bound, expiring scoped grant", () => {
  const context = createResolvedRequestContext({
    actorId, organizationId: "org-a", communityId: "guild-a", sessionId
  });
  const resource = {
    action: "community.audit.read",
    organizationId: "org-a",
    communityId: "guild-b"
  };
  const grant = {
    status: "active", actorId, scopeType: "community", organizationId: "org-a",
    communityId: "guild-b", actions: ["community.audit.read"],
    expiresAt: 2000
  };
  assert.equal(authorizePlatformGrant(context, grant, resource, 1000), true);
  assert.equal(authorizePlatformGrant(context, { ...grant, actorId: "999999999999999999" }, resource, 1000), false);
  assert.equal(authorizePlatformGrant(context, { ...grant, expiresAt: 1000 }, resource, 1000), false);
  assert.equal(authorizePlatformGrant(context, { ...grant, actions: [] }, resource, 1000), false);
  assert.equal(authorizePlatformGrant(context, { ...grant, communityId: "guild-c" }, resource, 1000), false);
  assert.equal(authorizePlatformGrant(context, grant, null, 1000), false);
  assert.equal(authorizePlatformGrant(context, grant, { organizationId: "org-a", communityId: "guild-b" }, 1000), false);
  assert.equal(authorizePlatformGrant(context, { ...grant, organizationId: undefined }, resource, 1000), false);
  assert.equal(authorizePlatformGrant(context, { ...grant, actions: [undefined] }, resource, 1000), false);
  assert.equal(authorizePlatformGrant(context, { ...grant, scopeType: "organization", communityId: null }, resource, 1000), true);
  assert.equal(authorizePlatformGrant(context, { ...grant, scopeType: "organization", organizationId: "org-b", communityId: null }, resource, 1000), false);
  assert.equal(authorizePlatformGrant(context, { ...grant, scopeType: "platform", organizationId: null, communityId: null }, resource, 1000), true);
  assert.equal(authorizePlatformGrant(context, { ...grant, scopeType: "platform", organizationId: "org-a", communityId: null }, resource, 1000), false);
  assert.equal(authorizePlatformGrant(context, { ...grant, scopeType: "unknown" }, resource, 1000), false);
});
