declare module "virtual:skillcheck-audio-wasm" {
  export default function init(): Promise<unknown>;
  export const analyze_pcm: ((samples: Float32Array) => Float64Array) | undefined;
}
