import type { Metadata } from "next";
import Link from "next/link";

import { DEMO_API_URL, fetchTips } from "@/lib/demo-api";

/**
 * ISR route. The page is cached and refreshed in the background after
 * `revalidate` seconds, so:
 *
 * - the first request caches the HTML;
 * - a request after the window serves the stale HTML and regenerates it;
 * - the next request serves the regenerated HTML.
 *
 * No rebuild is involved, which is exactly what the acceptance criteria prove.
 */
export const revalidate = 10;

export const metadata: Metadata = {
  title: "ISR · tip",
  description:
    "Page cached for ten seconds and regenerated in the background from the demo API.",
};

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function IsrTipPage({ params }: PageProps) {
  const { id } = await params;
  const { tips, error } = await fetchTips({ revalidateSeconds: 10 });

  const tip = tips.find((candidate) => candidate.id === id);
  const renderedAt = new Date().toISOString();

  return (
    <>
      <p className="meta">
        <Link href="/">Home</Link> / <code>/isr/[id]</code>
      </p>

      <h1>ISR · tip</h1>
      <p className="lead">
        This HTML is cached for <strong>10 seconds</strong>. After the window
        expires, the next request still serves the cached copy while the server
        regenerates it in the background, and the request after that shows the
        new content. The demo API keeps changing, so the page follows it without
        a rebuild.
      </p>

      <p>
        <span className="badge">revalidate = 10</span>{" "}
        <span className="badge">id: {id}</span>{" "}
        <span className="badge">rendered {renderedAt}</span>
      </p>

      {error ? (
        <p className="notice error">
          The demo API is not available: {error}. The cached HTML was regenerated
          from an empty response, so the list below is empty.
        </p>
      ) : null}

      <h2>Requested tip</h2>
      {tip ? (
        <table>
          <tbody>
            <tr>
              <th scope="row">Title</th>
              <td>{tip.title}</td>
            </tr>
            <tr>
              <th scope="row">Created</th>
              <td>
                <code>{tip.createdAt}</code>
              </td>
            </tr>
            <tr>
              <th scope="row">Id</th>
              <td>
                <code>{tip.id}</code>
              </td>
            </tr>
          </tbody>
        </table>
      ) : (
        <p className="notice">
          No tip with this id in the current snapshot. Tip ids are generated when
          the demo API starts, so open one of the links below; the list is the
          shared cache that the acceptance test watches.
        </p>
      )}

      <h2>
        Tips in the API: <strong>{tips.length}</strong>
      </h2>
      <p className="meta">
        <code>GET {DEMO_API_URL}/api/tips</code> with{" "}
        <code>next: {"{ revalidate: 10 }"}</code>
      </p>
      <ul className="links">
        {tips.map((candidate) => (
          <li key={candidate.id}>
            <Link href={`/isr/${candidate.id}`}>{candidate.title}</Link>{" "}
            <span className="meta">
              · <code>{candidate.id}</code> · {candidate.createdAt}
            </span>
          </li>
        ))}
      </ul>

      <h2>Proving it without a rebuild</h2>
      <pre>
        <code>{`# 1. cache the page and note the count
curl -s http://127.0.0.1:3100/isr/first | grep -o "Tips in the API: <strong>[0-9]*"

# 2. mutate the data
curl -s -X POST http://127.0.0.1:4010/api/tips \\
  -H "content-type: application/json" -d '{"title":"Added while ISR is warm"}'

# 3. wait past the window, then request twice: stale, then regenerated
sleep 11
curl -s http://127.0.0.1:3100/isr/first | grep -o "Tips in the API: <strong>[0-9]*"
curl -s http://127.0.0.1:3100/isr/first | grep -o "Tips in the API: <strong>[0-9]*"`}</code>
      </pre>

      <h2>On-demand revalidation (optional, secret)</h2>
      <p>
        A server build also exposes <code>POST /api/revalidate</code>. It requires{" "}
        <code>x-revalidate-secret</code> to match <code>REVALIDATE_SECRET</code>{" "}
        and then calls <code>revalidatePath</code> for this route:
      </p>
      <pre>
        <code>{`REVALIDATE_SECRET=local-only pnpm start
curl -s -X POST http://127.0.0.1:3100/api/revalidate \\
  -H "x-revalidate-secret: local-only" \\
  -H "content-type: application/json" -d '{"id":"${id}"}'`}</code>
      </pre>
    </>
  );
}
