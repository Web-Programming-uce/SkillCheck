// WP-192: a correctly signed event is accepted only within 300 seconds.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { billingEvent, deliver, nowSeconds, sign } from "./lib/webhook.mjs";

const send = (timestamp) => {
  const body = billingEvent({ id: `evt_security_${randomUUID()}` });
  return deliver(body, sign(body, { timestamp }));
};

const rejected = {
  "six minutes old": () => nowSeconds() - 360,
  "one day old": () => nowSeconds() - 86_400,
  "six minutes in the future": () => nowSeconds() + 360,
  "in milliseconds": () => Date.now(),
  "not a number": () => "now",
  "out of range": () => "9".repeat(30),
};

for (const [name, timestamp] of Object.entries(rejected)) {
  test(`rejects a signed event with a timestamp ${name}`, async () => {
    assert.equal((await send(timestamp())).status, 400);
  });
}

test("accepts a signed event inside the window", async () => {
  assert.equal((await send(nowSeconds() - 60)).status, 200);
});
