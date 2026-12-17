// WP-189: English practice requires the demo Premium plan.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { api, createAttempt } from "./lib/api.mjs";
import { login } from "./lib/auth.mjs";

let token;

before(async () => {
  token = await login("LEARNER");
  const me = await (await api("GET", "/me", { token })).json();
  assert.equal(me.entitlement, "FREE", "This case needs a learner with plan FREE. Recreate the security stack.");
});

test("the English challenge exists", async () => {
  const response = await api("GET", "/challenges/intro-en");
  assert.equal(response.status, 200);
  assert.equal((await response.json()).language, "EN");
});

test("plan FREE cannot create an English attempt", async () => {
  const response = await createAttempt(token, { challengeId: "intro-en" });
  assert.equal(response.status, 403);
});

test("extra body fields do not bypass the plan", async () => {
  const response = await createAttempt(token, {
    challengeId: "intro-en", language: "ES", plan: "DEMO_PREMIUM", entitlement: "DEMO_PREMIUM",
  });
  assert.equal(response.status, 403);
});

test("no English attempt was stored", async () => {
  const response = await api("GET", "/attempts?language=EN", { token });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).totalElements, 0);
});

test("plan FREE can create a Spanish attempt", async () => {
  const response = await createAttempt(token, { challengeId: "intro" });
  assert.equal(response.status, 201);
});
