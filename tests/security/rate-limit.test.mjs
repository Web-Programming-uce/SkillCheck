// WP-198: the gateway limits each client. Needs Redis (datastores overlay); without it the limiter is off.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { GATEWAY_URL, request, WEB_URL } from "./lib/http.mjs";

// Let the bucket (burst 20, 10 per second) refill, also for the test file that runs next.
afterEach(() => sleep(3_000));

async function burst(base, headers = () => ({})) {
  const responses = await Promise.all(Array.from({ length: 80 }, async (_, index) => {
    const response = await request(`${base}/api/v1/instance`, { pace: false, headers: headers(index) });
    await response.body?.cancel();
    return response;
  }));
  const limited = responses.filter((response) => response.status === 429);
  assert.ok(limited.length > 0, "No request was limited. Is the datastores overlay running?");
  assert.ok(responses.every((response) => [200, 429].includes(response.status)));
  return limited;
}

test("a burst is limited with 429", async () => {
  await burst(GATEWAY_URL);
});

test("429 tells the client when to retry", {
  todo: "SK-501-07: 429 has no Retry-After",
}, async () => {
  for (const response of await burst(GATEWAY_URL)) {
    assert.match(response.headers.get("retry-after") ?? "missing", /^[1-9]\d*$/);
  }
});

for (const [name, base] of [["gateway", GATEWAY_URL], ["web", WEB_URL]]) {
  test(`a forged X-Forwarded-For does not avoid the limit (${name})`, async () => {
    await burst(base, (index) => ({ "X-Forwarded-For": `203.0.113.${index + 1}` }));
  });
}

test("the client is served again after waiting", async () => {
  await burst(GATEWAY_URL);
  await sleep(3_000);
  assert.equal((await request(`${GATEWAY_URL}/api/v1/instance`)).status, 200);
});
