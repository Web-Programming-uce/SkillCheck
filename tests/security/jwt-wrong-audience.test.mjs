// WP-195: a genuine token of the same realm and user is rejected when it was not issued for the API.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { api } from "./lib/api.mjs";
import { claims, ISSUER, login } from "./lib/auth.mjs";

let valid;
let foreign;

before(async () => {
  valid = await login("LEARNER");
  // Keycloak creates this public client in every realm. It has no skillcheck-api audience mapper.
  foreign = await login("LEARNER", { clientId: "account-console", redirectUri: `${ISSUER}/account/` });
});

test("the tokens differ in audience, not in issuer, subject or validity", () => {
  const expected = claims(valid);
  const actual = claims(foreign);
  assert.ok([expected.aud].flat().includes("skillcheck-api"));
  assert.ok(![actual.aud].flat().includes("skillcheck-api"));
  assert.equal(actual.iss, expected.iss);
  assert.equal(actual.sub, expected.sub);
  assert.ok(actual.exp * 1000 > Date.now());
});

for (const path of ["/me", "/attempts", "/dashboard/summary"]) {
  test(`GET ${path} accepts the API token and rejects the other one`, async () => {
    assert.equal((await api("GET", path, { token: valid })).status, 200);
    assert.equal((await api("GET", path, { token: foreign })).status, 401);
  });
}
