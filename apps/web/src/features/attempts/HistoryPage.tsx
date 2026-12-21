import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Badge, Card, Select } from "@skillcheck/ui";
import { Link, useSearchParams } from "react-router-dom";
import { apiFetch } from "../../shared/api/http";
import { EmptyState, LoadingState, PageHeader, Pagination, RetryState } from "../../shared/components/PageElements";
import { useChallengesQuery } from "../challenges/queries";
import { attemptStatuses, statusLabels, type AttemptSummary, type Page } from "./api";

const pageSize = 10;
const attemptDate = new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "medium" });

export function HistoryPage() {
  const catalog = useChallengesQuery().data;
  const titles = new Map(catalog?.map(({ id, title }) => [id, title]));
  const [params, setParams] = useSearchParams();
  const requestedPage = Number(params.get("page") ?? 0);
  const page = Number.isSafeInteger(requestedPage) && requestedPage >= 0 ? requestedPage : 0;
  const language = ["ES", "EN"].find((value) => params.get("language") === value) ?? "";
  const status = attemptStatuses.find((value) => params.get("status") === value) ?? "";
  const query = useQuery({
    queryKey: ["attempts", language, status, page],
    queryFn: ({ signal }) => {
      const queryParams = new URLSearchParams({ page: String(page), size: String(pageSize) });
      if (language) queryParams.set("language", language);
      if (status) queryParams.set("status", status);
      return apiFetch<Page<AttemptSummary>>(`/attempts?${queryParams}`, { auth: true, signal });
    },
    placeholderData: keepPreviousData,
    meta: { inlineError: true },
  });

  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (key !== "page") next.delete("page");
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  }

  return <section className="grid gap-ui-lg">
    <PageHeader title="Historial" description="Consulta tus intentos y vuelve a sus resultados." />
    <Card className="grid gap-ui-md sm:grid-cols-2">
      <Select label="Idioma" value={language} onChange={(event) => update("language", event.target.value)}>
        <option value="">Todos</option><option value="ES">Español</option><option value="EN">Inglés</option>
      </Select>
      <Select label="Estado" value={status} onChange={(event) => update("status", event.target.value)}>
        <option value="">Todos</option>
        {attemptStatuses.map((value) => <option key={value} value={value}>{statusLabels[value]}</option>)}
      </Select>
    </Card>
    {query.isPending ? <LoadingState>Cargando intentos…</LoadingState> :
      query.isError ? <RetryState message="No pudimos cargar el historial." retry={() => void query.refetch()} /> :
      query.data.content.length ? <ul className="grid gap-ui-sm" role="list" aria-busy={query.isPlaceholderData}>
        {query.data.content.map((item, index) => <li key={item.id}>
          <Link to={`/intentos/${item.id}`}
            className="grid min-w-0 items-center gap-ui-xs rounded-ui-lg border border-ui-divider bg-ui-surface p-ui-md wrap-anywhere hover:bg-ui-surface-raised sm:grid-cols-[1fr_auto] sm:gap-ui-md">
            <div className="grid gap-ui-xs">
              <span className="font-ui-semibold text-ui-link underline underline-offset-4">
                <span className="sr-only">Intento {query.data.page * pageSize + index + 1} · </span>
                {titles.get(item.challengeId) ?? item.challengeId}
              </span>
              <time className="text-ui-sm text-ui-text-muted" dateTime={item.createdAt}>{attemptDate.format(new Date(item.createdAt))}</time>
            </div>
            <Badge className="justify-self-start"
              variant={item.status === "SCORED" ? "success" : item.status === "FAILED" ? "error" : "neutral"}>
              {statusLabels[item.status]}
            </Badge>
          </Link>
        </li>)}
      </ul> : <EmptyState title="No hay intentos para estos filtros." />}
    <Pagination page={page} totalPages={query.data?.totalPages} busy={query.isFetching}
      onChange={(next) => update("page", String(next))} />
  </section>;
}
