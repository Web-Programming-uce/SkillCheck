import { createPcmAnalyzer } from "@skillcheck/audio-wasm";

const measure = createPcmAnalyzer(async () => {
  const engine = await import("virtual:skillcheck-audio-wasm");
  if (!engine.analyze_pcm) throw new Error("Wasm build unavailable.");
  await engine.default();
  return engine.analyze_pcm;
});

export type RecordingSignal =
  | { kind: "unavailable" }
  | { kind: "measured"; rms: number; silenceRatio: number };

export async function readRecordingSignal(blob: Blob, signal: AbortSignal): Promise<RecordingSignal> {
  if (!blob.size || signal.aborted || typeof OfflineAudioContext === "undefined") return { kind: "unavailable" };
  try {
    const compressed = await blob.arrayBuffer();
    if (signal.aborted) return { kind: "unavailable" };
    const audio = await new OfflineAudioContext(1, 1, 48_000).decodeAudioData(compressed);
    let sampleCount = 0;
    let squaredSum = 0;
    let silentCount = 0;
    for (let channel = 0; channel < audio.numberOfChannels; channel++) {
      if (signal.aborted) return { kind: "unavailable" };
      const metrics = await measure(audio.getChannelData(channel));
      sampleCount += metrics.sampleCount;
      squaredSum += metrics.rms * metrics.rms * metrics.sampleCount;
      silentCount += metrics.silenceRatio * metrics.sampleCount;
    }
    if (!sampleCount || signal.aborted) return { kind: "unavailable" };
    return { kind: "measured", rms: Math.sqrt(squaredSum / sampleCount), silenceRatio: silentCount / sampleCount };
  } catch {
    return { kind: "unavailable" };
  }
}
