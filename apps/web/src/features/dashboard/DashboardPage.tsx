import { Card, Select } from "@skillcheck/ui";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "../auth/authStore";
import { apiFetch } from "../../shared/api/http";
import { Sparkline, type ScorePoint } from "./Sparkline";
import { statusLabels, type AttemptStatus } from "../attempts/api";
import { LoadingState, MetricCard, metricGridClass, PageHeader, RetryState, sectionTitleClass } from "../../shared/components/PageElements";

interface Summary {
  attemptsTotal: number;
  attemptsLast7Days: number;
  averageScore: number | null;
  bestScore: number | null;
  currentRank: string | null;
  scoreByDay: ScorePoint[];
  fillersPer100ByLanguage: { language: string; value: number | null }[];
}

interface AdminSummary {
  usersTotal: number;
  attemptsTotal: number;
  attemptsByStatus: Record<string, number>;
  avgScoreByLanguage: Record<string, number | null>;
}

const languageScoreFormat = new Intl.NumberFormat("es", { maximumFractionDigits: 2 });

function PersonalSummary() {
  const query = useQuery({
    queryKey: ["dashboard", "personal"],
    queryFn: ({ signal }) => apiFetch<Summary>("/dashboard/summary", { auth: true, signal }),
    meta: { inlineError: true },
  });
  if (query.isPending) return <LoadingState>Cargando panel…</LoadingState>;
  if (query.isError) return <RetryState message="No pudimos cargar el panel." retry={() => void query.refetch()} />;
  const data = query.data;
  return <>
    <dl className={metricGridClass}>
      <MetricCard label="Intentos">{data.attemptsTotal}</MetricCard>
      <MetricCard label="Intentos en los últimos 7 días">{data.attemptsLast7Days}</MetricCard>
      <MetricCard label="Puntaje promedio">{data.averageScore ?? "No disponible"}</MetricCard>
      <MetricCard label="Mejor puntaje">{data.bestScore ?? "No disponible"}</MetricCard>
      <MetricCard label="Rango actual">{data.currentRank ?? "No disponible"}</MetricCard>
    </dl>
    <Card className="grid gap-ui-sm"><h2 className={sectionTitleClass}>Progresión de puntajes</h2>
      {data.scoreByDay.some(({ avg }) => avg !== null) ?
        <Sparkline points={data.scoreByDay} /> : <p className="text-ui-text-muted">Todavía no hay evaluaciones con puntaje.</p>}
    </Card>
    <Card className="grid gap-ui-sm"><h2 className={sectionTitleClass}>Muletillas por cada 100 palabras</h2>
      {data.fillersPer100ByLanguage?.length ? <table aria-label="Muletillas por idioma"
        className="w-full border-collapse text-start [&_:is(th,td)]:border-b [&_:is(th,td)]:border-ui-divider [&_:is(th,td)]:py-ui-sm [&_:is(th,td)]:text-start">
        <thead><tr><th scope="col">Idioma</th><th scope="col">Promedio</th></tr></thead>
        <tbody>{data.fillersPer100ByLanguage.map(({ language, value }) =>
          <tr key={language}><th scope="row">{language === "ES" ? "Español" : language === "EN" ? "Inglés" : language}</th><td>{value ?? "No disponible"}</td></tr>)}</tbody>
      </table> : <p className="text-ui-text-muted">No disponible</p>}
    </Card>
  </>;
}

function AggregateSummary() {
  const query = useQuery({
    queryKey: ["dashboard", "admin"],
    queryFn: ({ signal }) => apiFetch<AdminSummary>("/admin/dashboard/summary", { auth: true, signal }),
    meta: { inlineError: true },
  });
  if (query.isPending) return <LoadingState>Cargando panel…</LoadingState>;
  if (query.isError) return <RetryState message="No pudimos cargar el panel." retry={() => void query.refetch()} />;
  return <>
    <h2 className={sectionTitleClass}>Resumen de la plataforma</h2>
    <dl className={metricGridClass}>
      <MetricCard label="Usuarios">{query.data.usersTotal}</MetricCard>
      <MetricCard label="Intentos">{query.data.attemptsTotal}</MetricCard>
    </dl>
    <div className="grid gap-ui-md md:grid-cols-2">
      <Card className="grid content-start gap-ui-sm">
        <h3 className={sectionTitleClass}>Intentos por estado</h3>
        <dl className="grid gap-ui-xs">
          {Object.entries(query.data.attemptsByStatus).map(([status, count]) =>
            <div className="flex items-center justify-between gap-ui-sm border-b border-ui-divider py-ui-xs" key={status}>
              <dt>{statusLabels[status as AttemptStatus] ?? status}</dt><dd className="font-ui-semibold tabular-nums">{count}</dd>
            </div>)}
        </dl>
      </Card>
      <Card className="grid content-start gap-ui-sm">
        <h3 className={sectionTitleClass}>Puntaje por idioma</h3>
        <dl className="grid gap-ui-xs">
          {Object.entries(query.data.avgScoreByLanguage).map(([language, score]) =>
            <div className="flex items-center justify-between gap-ui-sm border-b border-ui-divider py-ui-xs" key={language}>
              <dt>{language === "ES" ? "Español" : language === "EN" ? "Inglés" : language}</dt>
              <dd className="font-ui-semibold tabular-nums">{score == null ? "No disponible" : languageScoreFormat.format(score)}</dd>
            </div>)}
        </dl>
      </Card>
    </div>
  </>;
}

export function DashboardPage() {
  const admin = useAuthStore((state) => state.user?.roles.includes("ADMIN"));
  const [showAggregate, setShowAggregate] = useState(Boolean(admin));
  return <section className="grid gap-ui-lg">
    <PageHeader title="Panel" description={admin && showAggregate ? undefined : "Consulta tu actividad y la evolución de tus puntajes."}
      action={admin && <Select label="Vista del panel" value={showAggregate ? "aggregate" : "personal"}
        onChange={(event) => setShowAggregate(event.target.value === "aggregate")}>
        <option value="personal">Mi progreso</option><option value="aggregate">Resumen de la plataforma</option>
      </Select>} />
    {admin && showAggregate ? <AggregateSummary /> : <PersonalSummary />}
  </section>;
}
