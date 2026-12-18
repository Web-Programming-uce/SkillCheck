import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

const moduleId = "virtual:skillcheck-audio-wasm";
const fallbackId = "\0" + moduleId;
const bindings = fileURLToPath(new URL("../../packages/audio-wasm/generated/audio_wasm.js", import.meta.url));

export function audioWasmAssets(): Plugin {
  return {
    name: "skillcheck-audio-wasm",
    resolveId(id) {
      if (id === moduleId) return existsSync(bindings) ? bindings : fallbackId;
    },
    load(id) {
      if (id === fallbackId) {
        return "export const analyze_pcm = undefined; export default async function init() {}";
      }
    },
  };
}
