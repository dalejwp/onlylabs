// Unit tests for session signing (src/lib/auth.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { signSession, verifySession, getEnvAuth } from "../../src/lib/auth.ts";

const SECRET = "unit-test-secret-not-used-anywhere-else-000000";
const DAY = 24 * 60 * 60 * 1000;

test("a signed session verifies and returns its payload", () => {
  const payload = { e: "admin@example.com", t: Date.now() };
  const token = signSession(payload, SECRET);
  assert.match(token, /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  assert.deepEqual(verifySession(token, SECRET, DAY), payload);
});

test("a token signed with another secret is rejected", () => {
  const token = signSession({ e: "admin@example.com", t: Date.now() }, SECRET);
  assert.equal(verifySession(token, "a-different-secret", DAY), null);
});

test("a tampered payload is rejected", () => {
  const token = signSession({ e: "admin@example.com", t: Date.now() }, SECRET);
  const [, sig] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ e: "attacker@example.com", t: Date.now() }))
    .toString("base64url");
  assert.equal(verifySession(`${forged}.${sig}`, SECRET, DAY), null);
});

test("an expired session is rejected", () => {
  const token = signSession({ e: "admin@example.com", t: Date.now() - 2 * DAY }, SECRET);
  assert.equal(verifySession(token, SECRET, DAY), null);
});

test("malformed tokens are rejected without throwing", () => {
  for (const bad of ["", "abc", "a.b.c", "only-one-part."]) {
    assert.equal(verifySession(bad, SECRET, DAY), null);
  }
});

test("getEnvAuth fails closed when any auth variable is missing", () => {
  const keys = ["MC_ADMIN_EMAIL", "MC_ADMIN_PASSWORD", "MC_AUTH_SECRET"];
  const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  try {
    process.env.MC_ADMIN_EMAIL = "admin@example.com";
    process.env.MC_ADMIN_PASSWORD = "pw";
    process.env.MC_AUTH_SECRET = "s";
    assert.deepEqual(getEnvAuth(), { email: "admin@example.com", password: "pw", secret: "s" });
    for (const k of keys) {
      const v = process.env[k];
      delete process.env[k];
      assert.throws(() => getEnvAuth(), /Missing/);
      process.env[k] = v;
    }
  } finally {
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
});
