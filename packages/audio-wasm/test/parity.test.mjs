import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import init, { analyze_pcm, rms, silence_ratio } from "../generated/audio_wasm.js";
import { createPcmAnalyzer, measurePcm } from "../src/index.mjs";

test("built Rust Wasm and JavaScript agree on identical Float32 input", async () => {
  const bytes = readFileSync(new URL("../generated/audio_wasm_bg.wasm", import.meta.url));
  await init({ module_or_path: bytes });
  const analyze = createPcmAnalyzer(async () => analyze_pcm);
  const wave = Float32Array.from({ length: 96_000 }, (_, i) => i % 2048 < 512 ? 0 : Math.sin(i * .053) / 4);
  for (const pcm of [new Float32Array(), new Float32Array(64), Float32Array.of(NaN, Infinity),
    Float32Array.of(0, .01, -.01, -.02, NaN, Infinity, .25), wave]) {
    const reference = measurePcm(pcm);
    const rust = await analyze(pcm);
    assert.equal(rust.engine, "wasm");
    assert.equal(rust.sampleCount, reference.sampleCount);
    assert.equal(rust.silenceRatio, reference.silenceRatio);
    assert.ok(Math.abs(rust.rms - reference.rms) < 1e-12);
    assert.ok(Math.abs(rms(pcm) - reference.rms) < 1e-12);
    assert.equal(silence_ratio(pcm), reference.silenceRatio);
  }
});
