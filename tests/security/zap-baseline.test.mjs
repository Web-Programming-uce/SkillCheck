// node --test tests/security/zap-baseline.test.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { resolveTarget } from "./zap-baseline.mjs";

const loopback = "127.0.0.1,localhost";

test("accepts loopback targets", () => {
  assert.equal(resolveTarget("http://127.0.0.1:8080", loopback).port, "8080");
  assert.equal(resolveTarget("http://LOCALHOST:8081/api", loopback).hostname, "localhost");
});

for (const target of [
  "https://example.com",
  "http://127.0.0.1.example.com",
  "http://localhost.example.com:8080",
  "http://127.0.0.1@example.com",
  "http://example.com/?u=127.0.0.1",
  "http://user:pass@127.0.0.1:8080",
  "file:///etc/passwd",
  "127.0.0.1:8080",
]) {
  test(`rejects ${target}`, () => assert.throws(() => resolveTarget(target, loopback)));
}

test("accepts another host only when it is listed", () => {
  assert.throws(() => resolveTarget("https://qa.example.test", loopback));
  assert.equal(resolveTarget("https://qa.example.test", "qa.example.test").hostname, "qa.example.test");
});

test("stops before Docker for a foreign host", () => {
  const script = fileURLToPath(new URL("./zap-baseline.mjs", import.meta.url));
  // With an empty PATH, reaching Docker would report "Docker could not run" instead of the guard message.
  const run = spawnSync(process.execPath, [script, "https://example.com"], {
    encoding: "utf8",
    env: { SystemRoot: process.env.SystemRoot, PATH: "", ALLOWED_TARGETS: "" },
  });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /not in ALLOWED_TARGETS/);
});
