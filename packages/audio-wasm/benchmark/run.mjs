import init, { analyze_pcm } from "../generated/audio_wasm.js";
import binary from "../generated/audio_wasm_bg.wasm?url&no-inline";
import { measurePcm } from "../src/index.mjs";

function simulatePcm(samples) {
  return Float32Array.from({ length: samples }, (_, index) =>
    index % 4096 < 1024 ? 0 : Math.sin(index * 0.0576) * 0.35);
}

function measure(fn, input) {
  const start = performance.now();
  const output = fn(input);
  return { elapsed: performance.now() - start, output };
}

function summary(times) {
  const sorted = [...times].sort((first, second) => first - second);
  const at = (ratio) => Number(sorted[Math.ceil(sorted.length * ratio) - 1].toFixed(3));
  return { medianMs: at(.5), p95Ms: at(.95), samplesMs: times };
}

async function run() {
  const artifact = await fetch(binary);
  if (!artifact.ok) throw new Error("Wasm file is unavailable");
  const mime = artifact.headers.get("Content-Type");
  await init({ module_or_path: artifact });
  const wasm = (input) => {
    const [rms, silenceRatio, sampleCount] = analyze_pcm(input);
    return { rms, silenceRatio, sampleCount };
  };
  const input = simulatePcm(60 * 48_000);
  const funcs = { javascript: measurePcm, wasm };
  const times = { javascript: [], wasm: [] };
  const warmup = 8;
  const iterations = 25;
  for (let index = 0; index < warmup + iterations; index++) {
    const order = index % 2 ? ["wasm", "javascript"] : ["javascript", "wasm"];
    const results = {};
    for (const engine of order) {
      const measured = measure(funcs[engine], input);
      results[engine] = measured.output;
      if (index >= warmup) times[engine].push(measured.elapsed);
    }
    if (results.wasm.sampleCount !== results.javascript.sampleCount ||
        results.wasm.silenceRatio !== results.javascript.silenceRatio ||
        Math.abs(results.wasm.rms - results.javascript.rms) > 1e-12) {
      throw new Error("Rust and JavaScript results disagree");
    }
  }
  return {
    device: navigator.userAgent,
    samples: input.length,
    warmup,
    iterations,
    mime,
    parity: true,
    javascript: summary(times.javascript),
    wasm: summary(times.wasm),
  };
}

const result = document.querySelector("#result");
run().then((value) => {
  result.textContent = JSON.stringify(value);
  result.dataset.done = "true";
}).catch((error) => {
  result.textContent = error.message;
  result.dataset.done = "error";
});
