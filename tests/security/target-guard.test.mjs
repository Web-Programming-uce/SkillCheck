import assert from "node:assert/strict";
import { test } from "node:test";
import { request } from "./lib/http.mjs";
import { assertAllowedTarget } from "./lib/target-guard.mjs";

const rejected = [
  ["foreign host", "https://example.com", /not in ALLOWED_TARGETS/],
  ["loopback used as user info", "http://127.0.0.1@example.com", /credentials/],
  ["credentials on an allowed host", "http://user:pass@127.0.0.1:8081", /credentials/],
  ["allowed name as subdomain", "http://127.0.0.1.example.com", /not in ALLOWED_TARGETS/],
  ["allowed name as prefix", "http://localhost.example.com", /not in ALLOWED_TARGETS/],
  ["other scheme", "file:///etc/passwd", /http or https/],
  ["relative URL", "/api/v1/me", /absolute/],
];

for (const [name, url, reason] of rejected) {
  test(`rejects before any request: ${name}`, async (t) => {
    const network = t.mock.method(globalThis, "fetch", async () => new Response());
    await assert.rejects(request(url), reason);
    assert.equal(network.mock.callCount(), 0);
  });
}

test("allows loopback and does not follow redirects", async (t) => {
  const network = t.mock.method(globalThis, "fetch", async () => new Response());
  await request("http://127.0.0.1:8081/api/v1/challenges");
  await request("http://localhost:8080/");
  assert.equal(network.mock.callCount(), 2);
  for (const call of network.mock.calls) assert.equal(call.arguments[1].redirect, "manual");
});

test("another host is allowed only when it is listed exactly", () => {
  const allowed = "127.0.0.1, qa.skillcheck.test";
  assert.equal(assertAllowedTarget("https://qa.skillcheck.test/", allowed).hostname, "qa.skillcheck.test");
  assert.throws(() => assertAllowedTarget("https://skillcheck.test/", allowed), /not in ALLOWED_TARGETS/);
  assert.throws(() => assertAllowedTarget("https://example.com/", "*"), /not in ALLOWED_TARGETS/);
});
