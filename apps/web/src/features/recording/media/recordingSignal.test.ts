import { afterEach, expect, it, vi } from "vitest";
import { readRecordingSignal } from "./recordingSignal";

const alive = () => new AbortController().signal;
const compressed = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]).buffer;
const blob = { size: 4, arrayBuffer: async () => compressed } as Blob;

afterEach(() => vi.unstubAllGlobals());

it("decodes container bytes and measures both PCM channels", async () => {
  const channels = [Float32Array.of(0.5, -0.5), Float32Array.of(0, 0)];
  const decodeAudioData = vi.fn().mockResolvedValue({
    numberOfChannels: channels.length,
    getChannelData: (channel: number) => channels[channel],
  });
  vi.stubGlobal("OfflineAudioContext", class { decodeAudioData = decodeAudioData; });
  const result = await readRecordingSignal(blob, alive());
  expect(decodeAudioData).toHaveBeenCalledExactlyOnceWith(compressed);
  expect(result).toEqual({ kind: "measured", rms: Math.sqrt(.125), silenceRatio: .5 });
});

it("reports decode failures, discarded input and empty audio as unavailable", async () => {
  const decodeAudioData = vi.fn().mockRejectedValue(new Error("unsupported container"));
  vi.stubGlobal("OfflineAudioContext", class { decodeAudioData = decodeAudioData; });
  expect(await readRecordingSignal(blob, alive())).toEqual({ kind: "unavailable" });
  expect(await readRecordingSignal(blob, AbortSignal.abort())).toEqual({ kind: "unavailable" });
  expect(await readRecordingSignal(new Blob(), alive())).toEqual({ kind: "unavailable" });
  expect(decodeAudioData).toHaveBeenCalledTimes(1);
});
