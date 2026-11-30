import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import {
  acquireCommunityStaffSyncLease,
  renewCommunityStaffSyncLease,
  releaseCommunityStaffSyncLease
} from "../src/platform/community-sync-lock.js";

const raw = new DatabaseSync(":memory:");
raw.exec("PRAGMA foreign_keys = ON");
for (const migration of [
  "0001_initial.sql",
  "0023_platform_tenancy.sql",
  "0024_community_staff_identity.sql",
  "0029_community_staff_sync_locks.sql"
]) raw.exec(readFileSync(`migrations/${migration}`, "utf8"));

const db = {
  prepare(sql) {
    return {
      bind(...values) {
        const statement = raw.prepare(sql);
        return {
          run: async () => statement.run(...values),
          first: async () => statement.get(...values) ?? null
        };
      }
    };
  }
};

try {
  const now = 2_000_000_000;
  const orgId = "org-sync";
  raw.prepare(
    "INSERT INTO organizations(organization_id,slug,display_name,created_at,updated_at) VALUES(?,?,?,?,?)"
  ).run(orgId, orgId, "Sync Test", "2026-12-01", "2026-12-01");
  raw.prepare(
    "INSERT INTO communities(community_id,organization_id,discord_guild_id,display_name,created_at,updated_at) VALUES(?,?,?,?,?,?)"
  ).run("community-a", orgId, "123456789012345678", "A", "2026-12-01", "2026-12-01");
  raw.prepare(
    "INSERT INTO communities(community_id,organization_id,discord_guild_id,display_name,created_at,updated_at) VALUES(?,?,?,?,?,?)"
  ).run("community-b", orgId, "234567890123456789", "B", "2026-12-01", "2026-12-01");

  const tokenA = "A".repeat(48);
  const tokenB = "B".repeat(48);
  const tokenC = "C".repeat(48);
  const tokenOtherCommunity = "D".repeat(48);

  const first = await acquireCommunityStaffSyncLease(db, {
    communityId: "community-a", leaseToken: tokenA, nowSeconds: now
  });
  assert.equal(first.acquired, true);
  assert.equal(first.leaseExpiresAt, now + 120);

  const overlap = await acquireCommunityStaffSyncLease(db, {
    communityId: "community-a", leaseToken: tokenB, nowSeconds: now + 1
  });
  assert.deepEqual(overlap, { acquired: false, reason: "already_running" });

  assert.equal(await renewCommunityStaffSyncLease(db, {
    communityId: "community-a", leaseToken: tokenB, nowSeconds: now + 10
  }), false);
  assert.equal(await renewCommunityStaffSyncLease(db, {
    communityId: "community-a", leaseToken: tokenA, nowSeconds: now + 10
  }), true);

  const independent = await acquireCommunityStaffSyncLease(db, {
    communityId: "community-b", leaseToken: tokenOtherCommunity, nowSeconds: now + 10
  });
  assert.equal(independent.acquired, true);

  assert.equal(await releaseCommunityStaffSyncLease(db, {
    communityId: "community-a", leaseToken: tokenB, nowSeconds: now + 20
  }), false);
  assert.equal(await releaseCommunityStaffSyncLease(db, {
    communityId: "community-a", leaseToken: tokenA, nowSeconds: now + 20
  }), true);

  const reacquired = await acquireCommunityStaffSyncLease(db, {
    communityId: "community-a", leaseToken: tokenB, nowSeconds: now + 21
  });
  assert.equal(reacquired.acquired, true);

  assert.equal(await renewCommunityStaffSyncLease(db, {
    communityId: "community-a", leaseToken: tokenB, nowSeconds: now + 200
  }), false);
  const recovered = await acquireCommunityStaffSyncLease(db, {
    communityId: "community-a", leaseToken: tokenC, nowSeconds: now + 200
  });
  assert.equal(recovered.acquired, true);

  assert.equal(await releaseCommunityStaffSyncLease(db, {
    communityId: "community-a", leaseToken: tokenB, nowSeconds: now + 201
  }), false);
  assert.equal(await releaseCommunityStaffSyncLease(db, {
    communityId: "community-a",
    leaseToken: tokenC,
    nowSeconds: now + 202,
    outcome: "failed",
    errorCode: "discord_503"
  }), true);

  const state = raw.prepare(
    "SELECT lease_token, lease_expires_at, last_status, last_error_code, attempt_count FROM community_staff_sync_locks WHERE community_id=?"
  ).get("community-a");
  assert.equal(state.lease_token, null);
  assert.equal(state.lease_expires_at, 0);
  assert.equal(state.last_status, "failed");
  assert.equal(state.last_error_code, "discord_503");
  assert.equal(state.attempt_count, 3);

  assert.equal((await acquireCommunityStaffSyncLease(db, {
    communityId: "community-a", leaseToken: "short", nowSeconds: now
  })).reason, "invalid_input");

  console.log("PASS：每個 Discord 社群擁有獨立同步鎖");
  console.log("PASS：同一社群的重疊同步請求會被拒絕");
  console.log("PASS：只有持有正確 lease token 的執行者可續期或釋放");
  console.log("PASS：逾期 lease 可安全回收，舊執行者不能釋放新 lease");
  console.log("PASS：同步失敗狀態及安全錯誤代碼可被記錄");
} finally {
  raw.close();
}
