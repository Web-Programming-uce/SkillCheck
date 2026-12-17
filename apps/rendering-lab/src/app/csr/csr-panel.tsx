"use client";

import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { useState } from "react";

/**
 * Client component for `/csr`. It owns the TanStack Query client, the three
 * visible states and the `?fail=1` switch used by the acceptance test.
 */

type Tip = {
  id: string;
  title: string;
  createdAt: string;
};

const DEMO_API_URL = (
  process.env.NEXT_PUBLIC_DEMO_API_URL ?? "http://127.0.0.1:4010"
).replace(/\/+$/, "");

async function loadTips(forceError: boolean): Promise<Tip[]> {
  const failFlag =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("fail") === "1";

  if (forceError || failFlag) {
    throw new Error(
      "Forced error: ?fail=1 is active. Remove it or press Recover to load the data again.",
    );
  }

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

function TipsPanel() {
  const [forceError, setForceError] = useState(false);

  const query = useQuery({
    queryKey: ["tips", forceError],
    queryFn: () => loadTips(forceError),
    retry: false,
    refetchOnWindowFocus: false,
  });

  function recover() {
    setForceError(false);
    const url = new URL(window.location.href);
    url.searchParams.delete("fail");
    window.history.replaceState(null, "", url);
    void query.refetch();
  }

  const state = query.isPending ? "loading" : query.isError ? "error" : "data";

  return (
    <section className="csr" data-state={state} data-testid="csr-panel">
      <div className="controls">
        <button type="button" onClick={() => setForceError(true)}>
          Trigger error
        </button>
        <button type="button" onClick={() => void query.refetch()}>
          Refetch
        </button>
        <button type="button" onClick={recover}>
          Recover
        </button>
      </div>

      {query.isPending ? (
        <div className="state loading" data-testid="csr-loading">
          <h2>Loading</h2>
          <p>
            Waiting for <code>GET {DEMO_API_URL}/api/tips</code> from this
            browser tab.
          </p>
          <p className="meta" aria-hidden="true">
            ▮▮▮▮▮▮▮▮▮▮
          </p>
        </div>
      ) : null}

      {query.isError ? (
        <div className="state error" data-testid="csr-error">
          <h2>Error</h2>
          <p className="notice error">
            {query.error instanceof Error
              ? query.error.message
              : "Unknown error while loading the tips."}
          </p>
          <p className="meta">
            TanStack Query has retries disabled here so the failure shows up
            immediately.
          </p>
        </div>
      ) : null}

      {query.isSuccess ? (
        <div className="state data" data-testid="csr-data">
          <h2>Data</h2>
          <p className="meta">
            {query.data.length} tip(s), fetched at{" "}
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
                <span className="meta">
                  · <code>{tip.id}</code> · {tip.createdAt}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

export function CsrPanel() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, refetchOnWindowFocus: false },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <TipsPanel />
    </QueryClientProvider>
  );
}
