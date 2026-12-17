import type { Metadata } from "next";

import { CsrPanel } from "./csr-panel";

/**
 * The page itself is static: it ships a shell with no tips in the HTML. The
 * browser fetches the data, which is what `curl` versus the browser proves.
 */
export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "CSR · client fetch",
  description:
    "Client-side rendering with TanStack Query: loading, error and data states.",
};

const DEMO_API_URL =
  process.env.NEXT_PUBLIC_DEMO_API_URL ?? "http://127.0.0.1:4010";

export default function CsrPage() {
  return (
    <>
      <h1>CSR · client fetch</h1>
      <p className="lead">
        This HTML contains no tips: it is a shell that React hydrates in the
        browser. The panel below then calls the demo API with TanStack Query and
        renders one of three states — loading, error or data.
      </p>

      <p className="meta">
        Browser fetch: <code>GET {DEMO_API_URL}/api/tips</code>
      </p>

      <CsrPanel />

      <h2>How to see each state</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">State</th>
            <th scope="col">How to trigger it</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Loading</td>
            <td>Reload the page: the panel waits for the browser request.</td>
          </tr>
          <tr>
            <td>Error</td>
            <td>
              Append <code>?fail=1</code>, press <em>Trigger error</em>, or stop
              the demo API.
            </td>
          </tr>
          <tr>
            <td>Data</td>
            <td>Default path, with the demo API running.</td>
          </tr>
        </tbody>
      </table>

      <noscript>
        <p className="notice error">
          This route needs JavaScript: without it there is no client to fetch the
          data, and the page stays in the shell.
        </p>
      </noscript>

      <pre>
        <code>{`# the shell, without data
curl -s http://127.0.0.1:3100/csr | grep -c 'data-testid="csr-data"'   # 0

# the same data, fetched by the browser
# open http://127.0.0.1:3100/csr and watch the network tab`}</code>
      </pre>
    </>
  );
}
