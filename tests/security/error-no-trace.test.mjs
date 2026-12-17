// WP-196: errors use the right status and reveal no stack trace, class name or query.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { before, test } from "node:test";
import { api } from "./lib/api.mjs";
import { login } from "./lib/auth.mjs";
import { GATEWAY_URL, request } from "./lib/http.mjs";

const INTERNALS =
  /Exception|"trace"|\bat [\w.$]+\([\w.]+:\d+\)|\b(java|jakarta|javax|org|com|io|ec)\.[a-z]+\.|springframework|hibernate|tomcat|netty|SQLSTATE|\bselect\b.+\bfrom\b/i;

let token;

before(async () => {
  token = await login("LEARNER");
});

const key = () => ({ "Idempotency-Key": randomUUID() });
const cases = [
  ["an invalid parameter", 400, () => api("GET", "/challenges/search?size=abc")],
  ["an invalid identifier", 400, () => api("GET", "/attempts/not-a-uuid", { token })],
  ["malformed JSON", 400, () => api("POST", "/attempts", {
    token, headers: { ...key(), "Content-Type": "application/json" }, body: '{"challengeId":',
  })],
  ["a wrong JSON type", 400, () => api("POST", "/attempts", { token, headers: key(), json: ["intro"] })],
  ["an unknown API route", 404, () => api("GET", "/does-not-exist", { token })],
  ["an unknown challenge", 404, () => api("GET", "/challenges/does-not-exist")],
  ["a route outside the gateway", 404, () => request(`${GATEWAY_URL}/does-not-exist`)],
  ["an unsupported method", 405, () => api("DELETE", "/me", { token })],
  ["an unsupported media type", 415, () => api("POST", "/attempts", {
    token, headers: { ...key(), "Content-Type": "text/plain" }, body: "intro",
  }), "SK-501-06: an unsupported Content-Type returns 500"],
];

for (const [name, status, send, todo] of cases) {
  test(`${name} reveals no internals`, async () => {
    const response = await send();
    assert.ok(response.status >= 400);
    assert.doesNotMatch(await response.text(), INTERNALS);
  });

  test(`${name} returns ${status}`, { todo }, async () => {
    const response = await send();
    await response.body?.cancel();
    assert.equal(response.status, status);
  });
}
