// Unit tests for the route guard (middleware.ts). Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server.js";
import { middleware } from "../../middleware.ts";

const call = (path, cookie) =>
  middleware(new NextRequest(`http://localhost${path}`, cookie ? { headers: { cookie } } : {}));

test("public routes pass through without a session", () => {
  for (const path of ["/login", "/api/login", "/api/health", "/api/metrics", "/api/memory/notes", "/_next/static/x.js"]) {
    const res = call(path);
    assert.equal(res.headers.get("location"), null, path);
  }
});

test("private routes redirect to /login without a session cookie", () => {
  for (const path of ["/", "/api/tasks", "/api/status"]) {
    const res = call(path);
    assert.equal(res.status, 307, path);
    assert.equal(new URL(res.headers.get("location")).pathname, "/login");
  }
});

test("private routes pass through when a session cookie is present", () => {
  const res = call("/api/tasks", "mc_session=abc.def");
  assert.equal(res.headers.get("location"), null);
});
