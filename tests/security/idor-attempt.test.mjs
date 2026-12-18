// WP-187: an attempt is private to its owner, also for an ADMIN.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { before, test } from "node:test";
import { api, createAttempt } from "./lib/api.mjs";
import { login } from "./lib/auth.mjs";

let owner;
let stranger;
let id;

before(async () => {
  owner = await login("LEARNER");
  stranger = await login("ADMIN");
  const created = await createAttempt(owner, { challengeId: "intro" });
  assert.equal(created.status, 201);
  ({ id } = await created.json());
});

test("the owner can read the attempt", async () => {
  const response = await api("GET", `/attempts/${id}`, { token: owner });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).id, id);
});

test("another user gets 404, the same answer as for an unknown id", async () => {
  const unknownId = randomUUID();
  const foreign = await api("GET", `/attempts/${id}`, { token: stranger });
  const unknown = await api("GET", `/attempts/${unknownId}`, { token: stranger });
  assert.equal(foreign.status, 404);
  assert.equal(unknown.status, 404);
  // A different message would reveal that the attempt exists.
  const foreignBody = await foreign.json();
  const unknownBody = await unknown.json();
  assert.equal(foreignBody.message.replaceAll(id, "ID"), unknownBody.message.replaceAll(unknownId, "ID"));
});

test("another user does not see the attempt in the history", async () => {
  const response = await api("GET", "/attempts?size=50", { token: stranger });
  assert.equal(response.status, 200);
  assert.ok(!(await response.text()).includes(id));
});

test("another user cannot upload audio to the attempt", async () => {
  const body = new FormData();
  body.set("durationMs", "60000");
  body.set("file", new Blob([Buffer.from("1a45dfa3", "hex")], { type: "audio/webm" }), "synthetic.webm");
  const response = await api("PUT", `/attempts/${id}/audio`, { token: stranger, body });
  assert.equal(response.status, 404);
});

test("another user gets 404 when deleting the attempt", {
  todo: "SK-501-01: DELETE /api/v1/attempts/{id} does not exist",
}, async () => {
  const response = await api("DELETE", `/attempts/${id}`, { token: stranger });
  assert.equal(response.status, 404);
});

test("the attempt is unchanged after the foreign requests", async () => {
  const response = await api("GET", `/attempts/${id}`, { token: owner });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).status, "CREATED");
});
