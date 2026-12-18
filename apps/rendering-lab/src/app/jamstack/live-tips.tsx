"use client";

import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { useState } from "react";

/**
 * Live block of the Jamstack page.
 *
 * The page around it is a file rendered by `next build`. This component is the
 * only part that talks to the API, and it runs in the browser, so the static
 * part keeps working when the API is stopped: the block then shows the
 * build-time snapshot passed as `snapshot`.
 */

export type Snapshot = {
  titles: string[];
  fetchedAt: string;
  source: "demo-api" | "fallback";
};

type Tip = {
  id: string;
  title: string;
  createdAt: string;
};

const DEMO_API_URL = (
  process.env.NEXT_PUBLIC_DEMO_API_URL ?? "http://127.0.0.1:4010"
).replace(/\/+$/, "");

async function loadTips(): Promise<Tip[]> {
  const response = await fetch(`${DEMO_API_URL}/api/tips`, {
    headers: { accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(`The demo API answered HTTP ${response.status}.`);
  }

  const payload: unknown = await response.json();
  const tips =
    typeof payload === "object" && payload !== null && "tips" in payload
      ? (payload as { tips: unknown }).tips
      : null;

  if (!Array.isArray(tips)) {
    throw new Error("The demo API returned an unexpected payload.");
  }

  return tips as Tip[];
}

function LiveBlock({ snapshot }: { snapshot: Snapshot }) {
  const query = useQuery({
    queryKey: ["jamstack", "live-tips"],
    queryFn: loadTips,
    retry: 1,
    retryDelay: 400,
    refetchOnWindowFocus: false,
  });

  const state = query.isPending ? "loading" : query.isError ? "fallback" : "live";
  const visualState =
    state === "live" ? "data" : state === "fallback" ? "error" : "loading";

  return (
    <section
      className="csr"
      data-state={visualState}
      data-testid="live-block"
    >
      <div className="controls">
        <button type="button" onClick={() => void query.refetch()}>
          Ask the API again
        </button>
      </div>

      {query.isPending ? (
        <div className="state loading" data-testid="live-loading">
          <h2>Live block · loading</h2>
          <p>
            Asking <code>GET {DEMO_API_URL}/api/tips</code> from this browser tab.
            The rest of the page is already on screen.
          </p>
        </div>
      ) : null}

      {query.isError ? (
        <div className="state error" data-testid="live-fallback">
          <h2>Live block · fallback</h2>
          <p className="notice error">
            The demo API is not reachable (
            {query.error instanceof Error ? query.error.message : "unknown error"}
            ). The static part of this page still works; the block below comes
            from the snapshot captured while <code>next build</code> ran.
          </p>
          <p className="meta">
            Snapshot source: <code>{snapshot.source}</code> · captured{" "}
            <code>{snapshot.fetchedAt}</code> · {snapshot.titles.length} title(s)
          </p>
          <ul className="links">
            {snapshot.titles.map((title) => (
              <li key={title}>{title}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {query.isSuccess ? (
        <div className="state data" data-testid="live-data">
          <h2>Live block · API reachable</h2>
          <p className="meta">
            {query.data.length} tip(s) fetched by this browser at{" "}
            <code>
              {query.dataUpdatedAt > 0
                ? new Date(query.dataUpdatedAt).toISOString()
                : "not yet"}
            </code>
          </p>
          <ul className="links">
            {query.data.map((tip) => (
              <li key={tip.id}>
                <strong>{tip.title}</strong>{" "}
                <span className="meta">· {tip.createdAt}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

export function LiveTips({ snapshot }: { snapshot: Snapshot }) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: 1 } } }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <LiveBlock snapshot={snapshot} />
    </QueryClientProvider>
  );
}
