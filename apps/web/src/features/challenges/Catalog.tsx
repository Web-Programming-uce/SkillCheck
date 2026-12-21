
import { useRef } from "react";
import { Button } from "@skillcheck/ui";
import { ChallengeCard } from "./ChallengeCard";
import { useChallengesQuery } from "./queries";
import { useUIStore } from "../../stores/uiStore";
import { EmptyState, LoadingState, RetryState } from "../../shared/components/PageElements";

export function Catalog() {
  const heading = useRef<HTMLHeadingElement>(null);

  const language = useUIStore((state) => state.language);
  const setLanguage = useUIStore((state) => state.setLanguage);

  const {
    data: allChallenges = [],
    isPending,
    isError,
    refetch,
  } = useChallengesQuery();

  const challenges = allChallenges.filter(
    (challenge) => challenge.language === language,
  );

  function retry() {
    heading.current?.focus();
    void refetch();
  }

  return (
    <section
      className="mt-[clamp(1.8rem,5vw,3.5rem)]"
      aria-labelledby="catalogo"
    >
      <div className="mb-ui-md flex flex-wrap items-end justify-between gap-ui-sm">
        <div>
          <h2 id="catalogo" ref={heading} tabIndex={-1}
            className="text-[clamp(1.45rem,3vw,2rem)] font-ui-bold tracking-tight">
            Retos disponibles
          </h2>
          {!isPending && !isError && <p className="text-ui-sm text-ui-text-muted" role="status">
            {challenges.length === 1 ? "1 reto disponible" : `${challenges.length} retos disponibles`}
          </p>}
        </div>
        <div className="flex flex-wrap gap-ui-xs" role="group" aria-label="Idioma de los retos">
          <Button size="sm" variant={language === "ES" ? "primary" : "secondary"}
            aria-pressed={language === "ES"} onClick={() => setLanguage("ES")}>Español</Button>
          <Button size="sm" variant={language === "EN" ? "primary" : "secondary"}
            aria-pressed={language === "EN"} onClick={() => setLanguage("EN")}>Inglés</Button>
        </div>
      </div>

      {isPending && <LoadingState>Cargando retos…</LoadingState>}
      {isError && <RetryState message="No pudimos cargar los retos" retry={retry} />}

      {!isPending &&
        !isError &&
        (challenges.length === 0 ? (
          <EmptyState title="Aún no hay retos disponibles">Vuelve más tarde para consultar el catálogo.</EmptyState>
        ) : (
          <ul
            className="m-0 grid list-none grid-cols-1 gap-4 p-0 min-[38.01rem]:grid-cols-2 min-[62.01rem]:grid-cols-3"
            role="list"
          >
            {challenges.map((challenge) => (
              <li key={challenge.id}>
                <ChallengeCard challenge={challenge} />
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
