const silenceAmplitude = 0.01;

export function measurePcm(samples) {
  let squaredSum = 0;
  let silent = 0;
  let sampleCount = 0;
  for (let index = 0; index < samples.length; index++) {
    const amplitude = samples[index];
    if (!Number.isFinite(amplitude)) continue;
    squaredSum += amplitude * amplitude;
    if (Math.abs(amplitude) <= silenceAmplitude) silent++;
    sampleCount++;
  }
  if (sampleCount === 0) return { rms: 0, silenceRatio: 1, sampleCount };
  return { rms: Math.sqrt(squaredSum / sampleCount), silenceRatio: silent / sampleCount, sampleCount };
}

export function rms(samples) {
  return measurePcm(samples).rms;
}

export function silenceRatio(samples) {
  return measurePcm(samples).silenceRatio;
}

export function createPcmAnalyzer(loadWasm) {
  let wasm;
  return async (samples) => {
    if (typeof WebAssembly !== "undefined") {
      wasm ??= Promise.resolve().then(loadWasm).catch(() => null);
      const measure = await wasm;
      if (measure) {
        try {
          const [rms, silenceRatio, sampleCount] = measure(samples);
          if (Number.isFinite(rms) && rms >= 0 && silenceRatio >= 0 && silenceRatio <= 1 &&
              Number.isInteger(sampleCount) && sampleCount >= 0 && sampleCount <= samples.length) {
            return { rms, silenceRatio, sampleCount, engine: "wasm" };
          }
        } catch {
          // An unavailable Wasm runtime still uses the local reference.
        }
        wasm = Promise.resolve(null);
      }
    }
    return { ...measurePcm(samples), engine: "javascript" };
  };
}
