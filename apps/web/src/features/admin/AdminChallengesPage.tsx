import { Badge, Button, Card, Select, TextField } from "@skillcheck/ui";
import { useState } from "react";
import type { Challenge } from "../challenges/api";
import { useAdminChallenges } from "./useAdminChallenges";
import { ChallengeFormDialog } from "./ChallengeFormDialog";
import { DeleteChallengeDialog } from "./DeleteChallengeDialog";
import { challengeOptionLabels, difficulties } from "./challengeSchema";
import { EmptyState, LoadingState, PageHeader, Pagination, RetryState } from "../../shared/components/PageElements";

type Dialog = { type: "edit"; challenge?: Challenge } | { type: "delete"; challenge: Challenge };

export function AdminChallengesPage() {
  const [filters, setFilters] = useState({ q: "", language: "", difficulty: "", page: 0 });
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const query = useAdminChallenges(filters);
  return <section className="grid gap-ui-lg">
    <PageHeader title="Administrar retos" action={<Button onClick={() => setDialog({ type: "edit" })}>Nuevo reto</Button>} />
    <Card>
      <form className="grid items-end gap-ui-md sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_1fr_1fr]" onSubmit={(event) => {
        event.preventDefault();
        setFilters({ ...filters, q: search.trim(), page: 0 });
      }}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-ui-sm sm:col-span-2 lg:col-span-1">
          <TextField label="Buscar retos" type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
          <Button variant="secondary" type="submit">Buscar</Button>
        </div>
        <Select label="Idioma" value={filters.language} onChange={(event) => setFilters({ ...filters, language: event.target.value, page: 0 })}>
          <option value="">Todos</option><option value="ES">Español</option><option value="EN">Inglés</option>
        </Select>
        <Select label="Dificultad" value={filters.difficulty} onChange={(event) => setFilters({ ...filters, difficulty: event.target.value, page: 0 })}>
          <option value="">Todas</option>
          {difficulties.map((value) => <option key={value} value={value}>{challengeOptionLabels[value]}</option>)}
        </Select>
      </form>
    </Card>
    {query.isPending ? <LoadingState>Cargando retos…</LoadingState> : query.isError ?
      <RetryState message="No pudimos cargar los retos." retry={() => void query.refetch()} /> :
      !query.data.content.length ? <EmptyState title="No hay retos para estos filtros." /> :
      <Card className="p-ui-sm sm:p-ui-md">
        <table aria-label="Retos" aria-busy={query.isPlaceholderData} className="w-full border-collapse text-ui-sm
          [&_:is(th,td)]:px-ui-xs [&_:is(th,td)]:py-ui-sm [&_:is(th,td)]:text-start
          [&_thead]:bg-ui-surface-raised [&_tbody_tr+tr]:border-t [&_tbody_tr+tr]:border-ui-divider">
          <thead><tr><th scope="col">Título</th><th scope="col">Detalles</th><th scope="col">Acciones</th></tr></thead>
          <tbody>{query.data.content.map((challenge) => {
            const titleId = `admin-challenge-${challenge.id}`;
            const difficulty = difficulties.find((value) => value === challenge.difficulty);
            return <tr key={challenge.id}>
              <th scope="row" id={titleId} className="wrap-anywhere">{challenge.title}</th>
              <td><div className="flex flex-col items-start gap-ui-xs md:flex-row md:flex-wrap md:items-center">
                <span className="text-ui-text-muted">
                  <span aria-hidden="true">{challenge.language}</span>
                  <span className="sr-only">{challengeOptionLabels[challenge.language]}</span>
                </span>
                <Badge className="max-sm:p-0 max-sm:bg-transparent">
                  {difficulty ? challengeOptionLabels[difficulty] : challenge.difficulty}
                </Badge>
              </div></td>
              <td><div className="flex flex-wrap gap-ui-xs">
                <Button size="sm" variant="secondary" aria-describedby={titleId} onClick={() => setDialog({ type: "edit", challenge })}>Editar</Button>
                <Button size="sm" variant="ghost" className="text-ui-danger-text" aria-describedby={titleId}
                  onClick={() => setDialog({ type: "delete", challenge })}>Desactivar</Button>
              </div></td>
            </tr>;
          })}</tbody>
        </table>
      </Card>}
    <Pagination page={filters.page} totalPages={query.data?.totalPages} busy={query.isFetching}
      onChange={(page) => setFilters({ ...filters, page })} />
    {dialog?.type === "edit" && <ChallengeFormDialog challenge={dialog.challenge} close={() => setDialog(null)} />}
    {dialog?.type === "delete" && <DeleteChallengeDialog challenge={dialog.challenge} close={() => setDialog(null)} />}
  </section>;
}
