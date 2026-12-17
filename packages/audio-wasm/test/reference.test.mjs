import assert from "node:assert/strict";
import test from "node:test";
import { createPcmAnalyzer, measurePcm, rms, silenceRatio } from "../src/index.mjs";

test("RMS and silence use the same finite samples", () => {
  const pcm = Float32Array.of(.5, -.5, 0, 0, NaN, Infinity, -Infinity);
  assert.equal(rms(pcm), Math.sqrt(.125));
  assert.equal(silenceRatio(pcm), .5);
  assert.deepEqual(measurePcm(pcm), { rms: Math.sqrt(.125), silenceRatio: .5, sampleCount: 4 });
});

test("empty, invalid-only and silent input have distinct sample counts", () => {
  assert.deepEqual(measurePcm(new Float32Array()), { rms: 0, silenceRatio: 1, sampleCount: 0 });
  assert.deepEqual(measurePcm(Float32Array.of(NaN, Infinity)), { rms: 0, silenceRatio: 1, sampleCount: 0 });
  assert.deepEqual(measurePcm(new Float32Array(8)), { rms: 0, silenceRatio: 1, sampleCount: 8 });
  assert.equal(silenceRatio(Float32Array.of(.01, -.01, .02)), 2 / 3);
});

test("falls back after initialization or execution failure and retains the fallback", async () => {
  for (const load of [
    () => { throw new Error("compile unavailable"); },
    () => () => { throw new Error("runtime unavailable"); },
    () => () => Float64Array.of(NaN, 0, 1),
  ]) {
    let loads = 0;
    const analyze = createPcmAnalyzer(async () => { loads++; return load(); });
    for (let iteration = 0; iteration < 2; iteration++) {
      assert.deepEqual(await analyze(Float32Array.of(.5)), {
        rms: .5, silenceRatio: 0, sampleCount: 1, engine: "javascript",
      });
    }
    assert.equal(loads, 1);
  }
});

test("does not initialize Wasm when WebAssembly is absent", async () => {
  const original = globalThis.WebAssembly;
  try {
    globalThis.WebAssembly = undefined;
    let loads = 0;
    const analyze = createPcmAnalyzer(async () => { loads++; });
    assert.equal((await analyze(Float32Array.of(0))).engine, "javascript");
    assert.equal(loads, 0);
  } finally {
    globalThis.WebAssembly = original;
  }
});
