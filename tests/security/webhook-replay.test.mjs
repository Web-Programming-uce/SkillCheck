// WP-190: a billing event id is applied only once.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { before, test } from "node:test";
import { api } from "./lib/api.mjs";
import { claims, login } from "./lib/auth.mjs";
import { billingEvent, CHECKOUT, deliver, sign } from "./lib/webhook.mjs";

// Premium goes to the ADMIN user: the API has no downgrade and other cases need a FREE learner.
let premium;
let learner;

const plan = async (token) => (await (await api("GET", "/me", { token })).json()).entitlement;
const status = async (response) => {
  assert.equal(response.status, 200);
  return (await response.json()).status;
};

before(async () => {
  premium = await login("ADMIN");
  learner = await login("LEARNER");
  assert.equal(await plan(learner), "FREE", "This case needs a learner with plan FREE. Recreate the security stack.");
});

test("the same event activates Premium only the first time", async () => {
  const id = `evt_security_${randomUUID()}`;
  const body = billingEvent({ id, type: CHECKOUT, userId: claims(premium).sub });
  const signature = sign(body);
  assert.equal(await status(await deliver(body, signature)), "processed");
  assert.equal(await plan(premium), "DEMO_PREMIUM");
  assert.equal(await status(await deliver(body, signature)), "duplicate");

  // A used id cannot activate a plan again, even for another user and with a valid signature.
  const reused = billingEvent({ id, type: CHECKOUT, userId: claims(learner).sub });
  assert.equal(await status(await deliver(reused, sign(reused))), "duplicate");
  assert.equal(await plan(learner), "FREE");
});

test("simultaneous deliveries of one event are processed once", async () => {
  const body = billingEvent({ id: `evt_security_${randomUUID()}`, type: CHECKOUT, userId: claims(premium).sub });
  const signature = sign(body);
  const results = await Promise.all(
    Array.from({ length: 6 }, async () => status(await deliver(body, signature, { pace: false }))));
  assert.deepEqual(results.sort(), [...Array(5).fill("duplicate"), "processed"]);
});
