import type { Rank } from "@skillcheck/shared/rank";
import messages from "@skillcheck/shared/i18n/es.json";
import { Card, RankBadge } from "@skillcheck/ui";
import { Link, useParams } from "react-router-dom";
import { isAttemptId, isPendingAttempt, type AttemptScore } from "./api";
import { ScoreRing } from "./ScoreRing";
import { useAttemptStatus } from "./useAttemptStatus";
import { LoadingState, Notice, PageHeader, RetryState, sectionTitleClass } from "../../shared/components/PageElements";

const labels = messages.results;
const format = new Intl.NumberFormat("es");
const detailsClass = "rounded-ui-md border-[length:var(--sc-border-width)] border-ui-divider bg-ui-surface p-ui-md";
const summaryClass = "min-h-ui-target cursor-pointer py-ui-sm font-ui-semibold text-ui-link";
const scoreValueClass = "text-2xl font-ui-bold tabular-nums";
const clarityLabels = {
  mainIdea: labels.mainIdea,
  example: labels.example,
  closing: labels.closing,
};

function ScoreDetails({ score, language }: { score: AttemptScore; language: "ES" | "EN" }) {
  const { total, rank, duration, fillers, clarity, transcript, tip, methodology } = score;
  const contentLanguage = language.toLowerCase();

  return <>
    <Card className="grid items-center gap-ui-lg sm:grid-cols-[auto_1fr]">
      <div className="flex justify-center">
        <ScoreRing score={total} label={labels.total} />
      </div>
      <div className="grid gap-ui-sm">
        <h2 className={sectionTitleClass}>{labels.total}</h2>
        <p className="flex flex-wrap items-center gap-ui-sm">{labels.rank} <RankBadge rank={rank.toLowerCase() as Rank} /></p>
        <p className="text-ui-sm text-ui-text-muted">Evaluación de demostración. Usa una transcripción sintética y reglas de claridad.</p>
      </div>
    </Card>
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-ui-md">
      <Card className="grid content-start gap-ui-sm">
        <h2 className={sectionTitleClass}>{labels.duration}</h2>
        <p className={scoreValueClass}>{duration.score} / 100</p>
        {duration.seconds !== null && <p className="text-ui-text-muted">{format.format(duration.seconds)} s</p>}
      </Card>
      <Card className="grid content-start gap-ui-sm">
        <h2 className={sectionTitleClass}>{labels.fillers}</h2>
        <p className={scoreValueClass}>{fillers.score} / 100</p>
        <p>{format.format(fillers.per100Words)} muletillas por cada 100 palabras</p>
        <p>{fillers.wordCount} palabras</p>
        {fillers.confirmed.length > 0 && <ul lang={contentLanguage} className="list-disc ps-ui-lg">
          {fillers.confirmed.map(({ word, count }) => <li key={word}><span>{word}</span> ({count})</li>)}
        </ul>}
      </Card>
      <Card className="grid content-start gap-ui-sm">
        <h2 className={sectionTitleClass}>{labels.clarity}</h2>
        <p className={scoreValueClass}>{clarity.score} / 100</p>
        <dl className="grid grid-cols-[1fr_auto] gap-x-ui-sm gap-y-ui-xs">
          <dt>{labels.mainIdea}</dt><dd className="tabular-nums">{format.format(clarity.mainIdea)} / 1</dd>
          <dt>{labels.example}</dt><dd className="tabular-nums">{format.format(clarity.example)} / 1</dd>
          <dt>{labels.closing}</dt><dd className="tabular-nums">{format.format(clarity.closing)} / 1</dd>
        </dl>
        {clarity.evidence.length > 0 && <ul className="list-disc ps-ui-lg">
          {clarity.evidence.map(({ criterion, span }) => <li key={`${criterion}:${span}`}>
            {Object.hasOwn(clarityLabels, criterion) && <>{clarityLabels[criterion as keyof typeof clarityLabels]}{" "}</>}
            <q lang={contentLanguage}>{span}</q>
          </li>)}
        </ul>}
      </Card>
    </div>
    {tip && <Card className="grid gap-ui-sm"><h2 className={sectionTitleClass}>{labels.officialTip}</h2><p lang={contentLanguage}>{tip}</p></Card>}
    {transcript && <details className={detailsClass}>
      <summary className={summaryClass}>{labels.transcript}</summary>
      <p lang={contentLanguage}>{transcript}</p>
    </details>}
    <details className={detailsClass}>
      <summary className={summaryClass}>{labels.methodology}</summary>
      <p>{labels.methodDetails}</p>
      <dl className="mt-ui-md grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-ui-sm">
        <dt>Método de transcripción</dt><dd>{methodology.stt}</dd>
        <dt>Método de claridad</dt><dd>{methodology.llm}</dd>
        <dt>Versión de instrucciones</dt><dd>{methodology.promptVersion}</dd>
        <dt>Versión de rúbrica</dt><dd>{methodology.rubricVersion}</dd>
      </dl>
    </details>
  </>;
}

export function ResultsPage() {
  const { attemptId = "" } = useParams();
  const result = useAttemptStatus(attemptId);
  const attempt = result.data;

  return <section className="grid gap-ui-md wrap-anywhere">
    <PageHeader title={labels.title} action={<Link className="sc-ui-text-link" to="/historial">Volver al historial</Link>} />
    {!isAttemptId(attemptId) ? <Notice tone="error">No encontramos este intento.</Notice> :
      result.isPending ? <LoadingState>Cargando resultados…</LoadingState> :
      result.isError || !attempt ? <RetryState message="No pudimos cargar los resultados." retry={() => void result.refetch()} /> :
      isPendingAttempt(attempt.status) ? <LoadingState>{labels.pending + "…"}</LoadingState> :
      attempt.status === "REVIEW_REQUIRED" || attempt.status === "FAILED" || attempt.status === "CREATED" ?
        <><Notice tone="error">
          <p>{attempt.status === "CREATED" ? "El audio aún no se ha enviado." : labels.failed}</p>
          {attempt.status === "REVIEW_REQUIRED" && <p>{labels.reviewRequired}. {labels.reviewDetails}.</p>}
        </Notice>
          <Link className="sc-ui-text-link justify-self-start" to={`/retos/${encodeURIComponent(attempt.challengeId)}/grabar`}>Repetir</Link></> :
        attempt.score ? <ScoreDetails score={attempt.score} language={attempt.language} /> :
          <RetryState message="No pudimos recuperar la puntuación." retry={() => void result.refetch()} />}
  </section>;
}
