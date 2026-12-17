import type { Metadata } from "next";
import { headers } from "next/headers";
import { randomUUID } from "node:crypto";

import { DEMO_API_URL, fetchTips } from "@/lib/demo-api";

/**
 * Server-build implementation of `/ssr/headers` (selected by `pageExtensions`
 * in `next.config.ts`). `force-dynamic` keeps it out of the prerender pass, so
 * the HTML is produced on every request and `headers()` is readable.
 *
 * A static export has no server to read headers from, so the export build uses
 * `page.export.tsx` instead. Route segment config cannot be computed, which is
 * why the two variants are separate files rather than one conditional export.
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "SSR · headers",
  description:
    "Per-request HTML rendered from the incoming headers by the Next.js server.",
};

const HEADERS_OF_INTEREST = [
  "user-agent",
  "accept-language",
  "host",
  "x-forwarded-for",
  "x-real-ip",
  "sec-ch-ua",
] as const;

export default async function SsrHeadersPage() {
  const requestHeaders = await headers();
  const requestTime = new Date().toISOString();
  const renderId = randomUUID();

  const { tips, error } = await fetchTips({ cache: "no-store" });

  return (
    <>
      <h1>SSR · headers</h1>
      <p className="lead">
        This HTML is produced by the server for <strong>every request</strong>.
        The User-Agent comes from the incoming request, the time and the render
        id change on each reload, and the tips are read from the demo API without
        caching.
      </p>

      <p>
        <span className="badge">dynamic = force-dynamic</span>{" "}
        <span className="badge">render {renderId}</span>
      </p>

      <h2>Request</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Header</th>
            <th scope="col">Value received</th>
          </tr>
        </thead>
        <tbody>
          {HEADERS_OF_INTEREST.map((name) => (
            <tr key={name}>
              <td>
                <code>{name}</code>
              </td>
              <td>
                {requestHeaders.get(name) ?? (
                  <span className="meta">(not sent)</span>
                )}
              </td>
            </tr>
          ))}
          <tr>
            <td>
              <code>rendered-at</code>
            </td>
            <td>
              <code>{requestTime}</code>
            </td>
          </tr>
        </tbody>
      </table>

      <h2>Demo API, read on this request</h2>
      <p className="meta">
        <code>GET {DEMO_API_URL}/api/tips</code> with{" "}
        <code>cache: no-store</code>
      </p>
      {error ? (
        <p className="notice error">
          The demo API is not available: {error}. Start it with{" "}
          <code>node apps/rendering-lab/demo-api/server.mjs</code> and reload.
        </p>
      ) : (
        <ul>
          {tips.map((tip) => (
            <li key={tip.id}>
              <strong>{tip.title}</strong>{" "}
              <span className="meta">· created {tip.createdAt}</span>
            </li>
          ))}
        </ul>
      )}

      <p>
        Two requests with different <code>User-Agent</code> values return
        different HTML:
      </p>
      <pre>
        <code>{`curl -s -A "curl-alpha" http://127.0.0.1:3100/ssr/headers | grep -o "curl-alpha"
curl -s -A "curl-beta"  http://127.0.0.1:3100/ssr/headers | grep -o "curl-beta"`}</code>
      </pre>
    </>
  );
}
