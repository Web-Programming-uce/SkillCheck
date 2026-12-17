// WP-197: the web Nginx sends the browser security headers once on every kind of response.
import assert from "node:assert/strict";
import { test } from "node:test";
import { request, WEB_URL } from "./lib/http.mjs";

const pages = [
  ["the application", "/", 200],
  ["a missing file", "/does-not-exist.wasm", 404],
  ["the proxied API", "/api/v1/challenges", 200],
  ["a proxied API error", "/api/v1/me", 401],
];

for (const [name, path, status] of pages) {
  test(`${name} has the security headers`, async () => {
    const response = await request(`${WEB_URL}${path}`);
    await response.body?.cancel();
    assert.equal(response.status, status);
    // fetch joins repeated headers with a comma, so equality also proves each is sent once.
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("x-frame-options"), "DENY");
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    assert.doesNotMatch(response.headers.get("server") ?? "", /\d/);

    const csp = new Map((response.headers.get("content-security-policy") ?? "").split(";")
      .map((directive) => directive.trim().split(/\s+/)).map(([directive, ...sources]) => [directive, sources]));
    assert.deepEqual(csp.get("default-src"), ["'self'"]);
    assert.deepEqual(csp.get("object-src"), ["'none'"]);
    assert.deepEqual(csp.get("base-uri"), ["'self'"]);
    assert.deepEqual(csp.get("frame-ancestors"), ["'none'"]);
    const scripts = csp.get("script-src") ?? [];
    assert.ok(scripts.includes("'self'"));
    for (const unsafe of ["'unsafe-inline'", "'unsafe-eval'", "*", "http:", "https:", "data:"]) {
      assert.ok(!scripts.includes(unsafe), `script-src allows ${unsafe}`);
    }
  });
}
