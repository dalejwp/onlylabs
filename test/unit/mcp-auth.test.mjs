// Unit tests for the MCP bearer-token guard (src/lib/mcpAuth.ts). Run with: npm test
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { checkMcpBearer } from "../../src/lib/mcpAuth.ts";

const TOKEN = "a".repeat(64);
let saved;
beforeEach(() => { saved = process.env.MC_MCP_TOKEN; process.env.MC_MCP_TOKEN = TOKEN; });
afterEach(() => { if (saved === undefined) delete process.env.MC_MCP_TOKEN; else process.env.MC_MCP_TOKEN = saved; });

const req = (auth) =>
  new Request("http://localhost/api/memory", auth ? { headers: { authorization: auth } } : {});

test("fails closed with 503 when MC_MCP_TOKEN is not configured", () => {
  delete process.env.MC_MCP_TOKEN;
  assert.equal(checkMcpBearer(req(`Bearer ${TOKEN}`))?.status, 503);
});

test("rejects a request without a bearer token", () => {
  assert.equal(checkMcpBearer(req())?.status, 401);
  assert.equal(checkMcpBearer(req(`Basic ${TOKEN}`))?.status, 401);
});

test("rejects a wrong token of the same or a different length", () => {
  assert.equal(checkMcpBearer(req(`Bearer ${"b".repeat(64)}`))?.status, 401);
  assert.equal(checkMcpBearer(req("Bearer short"))?.status, 401);
});

test("accepts the configured token (case-insensitive scheme)", () => {
  assert.equal(checkMcpBearer(req(`Bearer ${TOKEN}`)), null);
  assert.equal(checkMcpBearer(req(`bearer ${TOKEN}`)), null);
});
