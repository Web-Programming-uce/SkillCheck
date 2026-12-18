export interface PcmMetrics {
  rms: number;
  silenceRatio: number;
  sampleCount: number;
}

export function measurePcm(samples: Float32Array): PcmMetrics;
export function rms(samples: Float32Array): number;
export function silenceRatio(samples: Float32Array): number;
export function createPcmAnalyzer(loadWasm: () => Promise<(samples: Float32Array) => Float64Array>):
  (samples: Float32Array) => Promise<PcmMetrics & { engine: "wasm" | "javascript" }>;
