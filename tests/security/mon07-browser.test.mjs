// WP-199 (MON-07): no cookies in the API and CORS only for the exact application origins.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { api, createAttempt } from "./lib/api.mjs";
import { login } from "./lib/auth.mjs";

let token;

before(async () => {
  token = await login("LEARNER");
});

test("API responses set no cookies", async () => {
  const responses = [
    await api("GET", "/challenges"),
    await api("GET", "/me"),
    await api("GET", "/me", { token }),
    await createAttempt(token, { challengeId: "intro" }),
  ];
  assert.deepEqual(responses.map((response) => response.status), [200, 401, 200, 201]);
  for (const response of responses) assert.deepEqual(response.headers.getSetCookie(), []);
});

const preflight = (origin) => api("OPTIONS", "/attempts", {
  headers: {
    Origin: origin,
    "Access-Control-Request-Method": "POST",
    "Access-Control-Request-Headers": "authorization,content-type,idempotency-key",
  },
});
const allowHeaders = (response) =>
  [...response.headers.keys()].filter((name) => name.startsWith("access-control-allow-"));

const disallowed = [
  "https://example.com", "http://127.0.0.1:8080.example.com", "https://localhost.example.com",
  "http://127.0.0.1:9999", "null",
];
for (const origin of disallowed) {
  test(`origin ${origin} gets no CORS permission`, async () => {
    const checked = await preflight(origin);
    assert.equal(checked.status, 403);
    assert.deepEqual(allowHeaders(checked), []);
    assert.deepEqual(allowHeaders(await api("GET", "/challenges", { headers: { Origin: origin } })), []);
  });
}

const allowed = {
  Capacitor: ["https://localhost"],
  Tauri: ["http://tauri.localhost", "https://tauri.localhost", "tauri://localhost"],
};
for (const [client, origins] of Object.entries(allowed)) {
  for (const origin of origins) {
    test(`${client} origin ${origin} is allowed without credentials`, async () => {
      const checked = await preflight(origin);
      assert.equal(checked.status, 200);
      assert.match(checked.headers.get("access-control-allow-methods") ?? "", /\bPOST\b/);
      const read = await api("GET", "/challenges", { headers: { Origin: origin } });
      assert.equal(read.status, 200);
      for (const response of [checked, read]) {
        assert.equal(response.headers.get("access-control-allow-origin"), origin);
        assert.equal(response.headers.get("access-control-allow-credentials"), null);
      }
    });
  }
}
