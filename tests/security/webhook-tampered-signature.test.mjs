// WP-191: a billing event is accepted only with a signature of its exact content.
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { before, test } from "node:test";
import { api } from "./lib/api.mjs";
import { claims, login } from "./lib/auth.mjs";
import { billingEvent, CHECKOUT, deliver, nowSeconds, sign } from "./lib/webhook.mjs";

const id = `evt_security_${randomUUID()}`;
let learner;
let body;

const plan = async () => (await (await api("GET", "/me", { token: learner })).json()).entitlement;

before(async () => {
  learner = await login("LEARNER");
  assert.equal(await plan(), "FREE", "This case needs a learner with plan FREE. Recreate the security stack.");
  body = billingEvent({ id, type: CHECKOUT, userId: claims(learner).sub });
});

const flipLastDigit = (signature) => signature.slice(0, -1) + (signature.endsWith("0") ? "1" : "0");
const attacks = {
  "one changed digit": () => flipLastDigit(sign(body)),
  "another secret": () => sign(body, { secret: randomBytes(24).toString("hex") }),
  "the signature of another body": () => sign(billingEvent({ id, type: CHECKOUT, userId: "someone-else" })),
  "a changed timestamp": () => sign(body).replace(/^t=\d+/, `t=${nowSeconds() + 5}`),
  "an empty digest": () => `t=${nowSeconds()},v1=`,
  "no digest": () => `t=${nowSeconds()}`,
  "no header": () => undefined,
};

for (const [name, signature] of Object.entries(attacks)) {
  test(`rejects an event with ${name}`, async () => {
    assert.equal((await deliver(body, signature())).status, 400);
  });
}

test("the rejected events changed nothing", async () => {
  assert.equal(await plan(), "FREE");
  // The id is still unused: a signed event with the same id is not a duplicate.
  const unused = billingEvent({ id });
  const response = await deliver(unused, sign(unused));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).status, "ignored");
});
