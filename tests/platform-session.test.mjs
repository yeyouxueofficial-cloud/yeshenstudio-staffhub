import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { resolvePlatformSession } from "../src/platform/platform-session.js";

const raw = new DatabaseSync(":memory:");
raw.exec("PRAGMA foreign_keys = ON");
raw.exec(readFileSync("migrations/0001_initial.sql", "utf8"));
raw.exec(readFileSync("migrations/0008_v038_session_security.sql", "utf8"));

const db = {
  prepare(sql) {
    return {
      bind(...values) {
        return {
          first: async () => raw.prepare(sql).get(...values) ?? null
        };
      }
    };
  }
};

try {
  const now = 2000000000;
  const actorId = "123456789012345678";
  const validHash = "a".repeat(64);
  const expiredHash = "b".repeat(64);
  const idleHash = "c".repeat(64);
  const futureHash = "d".repeat(64);

  const insert = raw.prepare(
    "INSERT INTO sessions(token_hash,discord_id,expires_at,last_seen_at) VALUES(?,?,?,?)"
  );
  insert.run(validHash, actorId, now + 3600, now - 60);
  insert.run(expiredHash, actorId, now, now - 60);
  insert.run(idleHash, actorId, now + 3600, now - 1801);
  insert.run(futureHash, actorId, now + 3600, now + 120);

  const valid = await resolvePlatformSession(db, { tokenHash: validHash, nowSeconds: now });
  assert.equal(valid.actorId, actorId);
  assert.equal(valid.sessionId, validHash);
  assert.equal(Object.isFrozen(valid), true);
  assert.equal(await resolvePlatformSession(db, { tokenHash: expiredHash, nowSeconds: now }), null);
  assert.equal(await resolvePlatformSession(db, { tokenHash: idleHash, nowSeconds: now }), null);
  assert.equal(await resolvePlatformSession(db, { tokenHash: futureHash, nowSeconds: now }), null);
  assert.equal(await resolvePlatformSession(db, { tokenHash: "not-a-token-hash", nowSeconds: now }), null);
  assert.equal(await resolvePlatformSession(db, { tokenHash: "e".repeat(64), nowSeconds: now }), null);

  console.log("PASS：有效 Session 可建立平台層 Discord 身分");
  console.log("PASS：Session 身分驗證不依賴舊版 staff 全域主鍵");
  console.log("PASS：絕對期限、閒置期限、未來時間及無效雜湊均預設拒絕");
} finally {
  raw.close();
}
