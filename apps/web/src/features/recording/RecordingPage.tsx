import { Badge, Card } from "@skillcheck/ui";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { useChallengeQuery } from "../challenges/queries";
import { apiFetch, ApiClientError } from "../../shared/api/http";
import { RecordingPanel, type RecordingPanelProps } from "./components/RecordingPanel";
import { LoadingState, Notice, PageHeader, RetryState, sectionTitleClass } from "../../shared/components/PageElements";

function EnglishRecording(props: RecordingPanelProps) {
  const profile = useQuery({
    queryKey: ["me"],
    queryFn: ({ signal }) => apiFetch<{ entitlement: "FREE" | "DEMO_PREMIUM" }>("/me", { auth: true, signal }),
    meta: { inlineError: true },
  });

  if (profile.isPending) return <LoadingState>Comprobando tu plan…</LoadingState>;
  if (profile.isError) return <RetryState message="No pudimos comprobar tu acceso al reto." retry={() => void profile.refetch()} />;
  if (profile.data.entitlement !== "DEMO_PREMIUM") return <Card className="grid gap-ui-sm">
    <h2 className={sectionTitleClass}>Práctica en inglés</h2>
    <p>Necesitas el plan Premium de demostración para grabar este reto.</p>
    <Link className="sc-ui-text-link justify-self-start" to="/perfil">Ver mi plan</Link>
  </Card>;
  return <RecordingPanel {...props} />;
}

export function RecordingPage(props: Omit<RecordingPanelProps, "challenge">) {
  const { challengeId = "" } = useParams();
  const query = useChallengeQuery(challengeId);

  const catalogLink = <Link className="sc-ui-text-link" to="/">Volver al catálogo</Link>;
  if (query.isPending) return <section className="grid gap-ui-md">
    <PageHeader title="Grabación" action={catalogLink} />
    <LoadingState>Cargando reto…</LoadingState>
  </section>;
  if (query.isError || !query.data) {
    const missing = query.error instanceof ApiClientError && query.error.status === 404;
    return <section className="grid gap-ui-md">
      <PageHeader title="Grabación" action={catalogLink} />
      {missing ? <Notice tone="error">No encontramos este reto</Notice> :
        <RetryState message="No pudimos cargar el reto" retry={() => void query.refetch()} />}
    </section>;
  }
  const challenge = query.data;
  return (
    <section className="grid gap-ui-lg">
      <PageHeader title={challenge.title} action={catalogLink} />
      <div className="grid items-start gap-ui-md md:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <Card className="grid min-w-0 gap-ui-md wrap-anywhere">
          <h2 className={sectionTitleClass}>Tu reto</h2>
          <p>{challenge.description}</p>
          <div className="flex flex-wrap gap-ui-xs">
            <Badge>{challenge.language === "ES" ? "Español" : "Inglés"}</Badge>
            <Badge variant="info">{challenge.durationSeconds} segundos</Badge>
          </div>
          <p className="border-t border-ui-divider pt-ui-md text-ui-sm text-ui-text-muted">
            Tu audio se mantiene en memoria hasta que decidas enviarlo o descartarlo.
          </p>
        </Card>
        {challenge.language === "EN" ?
          <EnglishRecording key={challenge.id} challenge={challenge} {...props} /> :
          <RecordingPanel key={challenge.id} challenge={challenge} {...props} />}
      </div>
    </section>
  );
}
