import { useEffect, useState } from "react";
import { readRecordingSignal, type RecordingSignal } from "../media/recordingSignal";

export function RecordingSignalIndicator({ blob }: { blob: Blob }) {
  const [result, setResult] = useState<{ blob: Blob; value: RecordingSignal }>();
  useEffect(() => {
    const lifetime = new AbortController();
    void readRecordingSignal(blob, lifetime.signal).then((value) => {
      if (!lifetime.signal.aborted) setResult({ blob, value });
    });
    return () => lifetime.abort();
  }, [blob]);

  const reading = result?.blob === blob ? result.value : undefined;
  return (
    <div className="rounded-ui-md bg-ui-surface-raised p-3" role="status">
      <p className="font-ui-semibold">Indicador de audio (sin puntuación)</p>
      {!reading && <p>Comprobando la señal de tu grabación…</p>}
      {reading?.kind === "unavailable" && <p>No pudimos medir la señal. Puedes escuchar y enviar la grabación.</p>}
      {reading?.kind === "measured" && (
        <>
          <p>Intensidad RMS {reading.rms.toFixed(3)} · Silencio estimado {Math.round(reading.silenceRatio * 100)} %</p>
          {reading.silenceRatio >= 0.95 && <p>Se detectó muy poca señal. Escucha tu grabación antes de enviarla.</p>}
        </>
      )}
    </div>
  );
}
