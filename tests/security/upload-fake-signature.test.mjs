// WP-193: the upload checks the real content of the file, not its name or declared type.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { api, createAttempt } from "./lib/api.mjs";
import { login } from "./lib/auth.mjs";

const WEBM = Buffer.from("1a45dfa3", "hex");
let token;

before(async () => {
  token = await login("LEARNER");
});

async function upload(content, type, name) {
  const created = await createAttempt(token, { challengeId: "intro" });
  assert.equal(created.status, 201);
  const { id } = await created.json();
  const body = new FormData();
  body.set("durationMs", "60000");
  body.set("file", new Blob([content], { type }), name);
  const response = await api("PUT", `/attempts/${id}/audio`, { token, body });
  await response.body?.cancel();
  return { id, status: response.status };
}

const IMAGE_AS_AUDIO = "SK-501-03: image files are accepted as audio";
const fakes = [
  ["HTML named as WebM", "<!doctype html><script>1</script>", "audio/webm", "synthetic.webm"],
  ["a Windows program named as WAV", "MZ\x90\0synthetic", "audio/wav", "synthetic.wav"],
  ["a ZIP named as OGG", "PK\x03\x04synthetic", "audio/ogg", "synthetic.ogg"],
  ["an empty file", "", "audio/webm", "synthetic.webm"],
  ["WebM content declared as WAV", WEBM, "audio/wav", "synthetic.wav"],
  ["WebM content declared as HTML", WEBM, "text/html", "synthetic.html"],
  // These image formats share their first bytes with WAV (RIFF) and MP4 (ftyp).
  ["a WebP image named as WAV", "RIFF\x10\0\0\0WEBPVP8 ", "audio/wav", "synthetic.wav", IMAGE_AS_AUDIO],
  ["a HEIC image named as M4A", "\0\0\0\x18ftypheic\0\0\0\0", "audio/mp4", "synthetic.m4a", IMAGE_AS_AUDIO],
];

for (const [name, content, type, file, todo] of fakes) {
  test(`rejects ${name}`, { todo }, async () => {
    const { id, status } = await upload(content, type, file);
    assert.equal(status, 400);
    const attempt = await (await api("GET", `/attempts/${id}`, { token })).json();
    assert.equal(attempt.status, "CREATED");
  });
}

test("accepts content with a WebM signature", async () => {
  const { status } = await upload(WEBM, "audio/webm", "synthetic.webm");
  assert.equal(status, 202);
});
