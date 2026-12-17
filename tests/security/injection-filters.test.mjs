// WP-194: search text and filters are data. They never reach SQL as code or cause a server error.
import assert from "node:assert/strict";
import { afterEach, before, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { api } from "./lib/api.mjs";
import { login } from "./lib/auth.mjs";

const payloads = {
  "a quote": "'",
  "a tautology": "' OR '1'='1",
  "a UNION": "' UNION SELECT user_id, plan FROM user_entitlements --",
  "a stacked statement": "'; DROP TABLE challenges; --",
  "a percent sign": "%",
  "an underscore": "_",
  "a backslash": "\\",
  "1000 characters": "a".repeat(1000),
  "a NUL character": "a\0b",
};

const OUTAGE = "SK-501-04: invalid input returns 503 and removes replicas";
// Only the inputs that fail today. Remove the entry when the incident is fixed.
const incident = (name, filter) =>
  name === "a NUL character" && ["q", "language", "challengeId"].includes(filter) ? OUTAGE : undefined;

let token;
let total;
let serverFailed = false;

function assertNoServerError(response) {
  serverFailed = response.status >= 500;
  assert.ok(!serverFailed, `HTTP ${response.status}`);
}

// The load balancer drops a replica for 5 seconds after a 503. Wait after a failure, so each
// result belongs to its own input and the next cases start with both replicas.
afterEach(async () => {
  if (serverFailed) await sleep(6_000);
  serverFailed = false;
});

const search = (params) => api("GET", `/challenges/search?${new URLSearchParams(params)}`);

before(async () => {
  token = await login("LEARNER");
  total = (await (await search({})).json()).totalElements;
  assert.ok(total > 0, "The seeded catalog is empty.");
});

for (const [name, value] of Object.entries(payloads)) {
  test(`q treats ${name} as text`, { todo: incident(name, "q") }, async () => {
    const response = await search({ q: value });
    assertNoServerError(response);
    // No seeded challenge contains these texts, so any row means the input changed the query.
    if (response.status === 200) assert.equal((await response.json()).totalElements, 0);
  });

  for (const filter of ["language", "difficulty", "objective", "sort"]) {
    test(`search filter ${filter} handles ${name}`, { todo: incident(name, filter) }, async () => {
      const response = await search({ [filter]: value });
      assertNoServerError(response);
      if (response.status === 200) assert.equal((await response.json()).totalElements, 0);
    });
  }

  for (const filter of ["challengeId", "language", "status"]) {
    test(`history filter ${filter} handles ${name}`, { todo: incident(name, filter) }, async () => {
      const response = await api("GET", `/attempts?${new URLSearchParams({ [filter]: value })}`, { token });
      assertNoServerError(response);
      if (response.status === 200) assert.equal((await response.json()).totalElements, 0);
    });
  }
}

test("sort handles a separator without a field", {
  todo: "SK-501-05: sort=, returns 500",
}, async () => {
  const response = await search({ sort: "," });
  assertNoServerError(response);
});

test("page handles the largest integer", { todo: OUTAGE }, async () => {
  assertNoServerError(await search({ page: "2147483647", size: "50" }));
});

test("two invalid searches do not interrupt the API for other requests", { todo: OUTAGE }, async () => {
  await search({ language: "a\0b" });
  await search({ language: "a\0b" });
  const others = [];
  for (let index = 0; index < 5; index += 1) others.push((await api("GET", "/instance")).status);
  serverFailed = others.some((status) => status >= 500);
  assert.deepEqual(others, [200, 200, 200, 200, 200]);
});

test("the catalog is intact", async () => {
  assert.equal((await (await search({})).json()).totalElements, total);
});
