// WP-188: role USER cannot reach administrative operations.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { api } from "./lib/api.mjs";
import { login } from "./lib/auth.mjs";

const challenge = {
  id: "security-suite", title: "Synthetic", description: "Synthetic", language: "ES", durationSeconds: 60,
};
const operations = [
  ["GET", "/admin/dashboard/summary"],
  ["POST", "/challenges", challenge],
  ["PUT", "/challenges/intro", challenge],
  ["DELETE", "/challenges/intro"],
];

let user;
let admin;

before(async () => {
  user = await login("LEARNER");
  admin = await login("ADMIN");
});

for (const [method, path, json] of operations) {
  test(`${method} ${path} returns 403 for USER`, async () => {
    const response = await api(method, path, { token: user, json });
    assert.equal(response.status, 403);
  });

  test(`${method} ${path} returns 401 without a token`, async () => {
    const response = await api(method, path, { json });
    assert.equal(response.status, 401);
  });
}

test("ADMIN can read the administrative dashboard", async () => {
  const response = await api("GET", "/admin/dashboard/summary", { token: admin });
  assert.equal(response.status, 200);
});

test("the rejected operations did not change the catalog", async () => {
  const intro = await api("GET", "/challenges/intro");
  assert.equal(intro.status, 200);
  assert.notEqual((await intro.json()).title, challenge.title);
  assert.equal((await api("GET", `/challenges/${challenge.id}`)).status, 404);
});
