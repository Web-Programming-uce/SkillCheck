import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";

import { DEMO_API_URL, fetchTips, type Tip } from "@/lib/demo-api";

/**
 * Pages Router demonstration (`pages/`, not `app/`).
 *
 * `getServerSideProps` only exists in the server build. `RENDERING_MODE` is
 * inlined by `next.config.ts` at build time, so the static export evaluates the
 * export below to `undefined`, which is what lets `output: "export"` accept this
 * page. The two routers coexist: no App Router route claims `/legacy/*`.
 */

type Props = {
  tips: Tip[];
  error: string | null;
  renderedAt: string;
  userAgent: string;
  accepts: string;
};

const serverBuild = process.env.RENDERING_MODE !== "export";

export const getServerSideProps: GetServerSideProps<Props> | undefined =
  serverBuild
    ? async ({ req, res }) => {
        const { tips, error } = await fetchTips({ cache: "no-store" });

        // The Pages Router owns the response headers here. `no-store` makes the
        // per-request behaviour visible in `curl -I`.
        res.setHeader("cache-control", "no-store, must-revalidate");
        res.setHeader("x-rendered-by", "pages-router/getServerSideProps");

        return {
          props: {
            tips,
            error,
            renderedAt: new Date().toISOString(),
            userAgent: req.headers["user-agent"] ?? "unknown",
            accepts: req.headers.accept ?? "unknown",
          },
        };
      }
    : undefined;

export default function LegacyGsspPage(props: Partial<Props>) {
  const { tips = [], error = null, renderedAt, userAgent, accepts } = props;

  return (
    <>
      <Head>
        <title>Pages Router · getServerSideProps</title>
        <meta
          name="description"
          content="Pages Router route rendered on the server on every request."
        />
      </Head>

      <p className="meta">
        <Link href="/">Home</Link> / <code>/legacy/gssp</code>{" "}
        <span className="badge">Pages Router</span>
      </p>

      <h1>Pages Router · getServerSideProps</h1>
      <p className="lead">
        This page lives in <code>src/pages/legacy/</code>, not in the App Router.{" "}
        {serverBuild ? (
          <>
            Its data comes from <code>getServerSideProps</code>, so the HTML is
            built on the server for every request and the response is marked{" "}
            <code>no-store</code>.
          </>
        ) : (
          <>
            The data function is absent in this build, because a folder of static
            files cannot render per request.
          </>
        )}
      </p>

      {serverBuild ? (
        <>
          <table>
            <tbody>
              <tr>
                <th scope="row">Rendered at</th>
                <td>
                  <code>{renderedAt ?? "unknown"}</code>
                </td>
              </tr>
              <tr>
                <th scope="row">User-Agent</th>
                <td>
                  <code>{userAgent ?? "unknown"}</code>
                </td>
              </tr>
              <tr>
                <th scope="row">Accept</th>
                <td>
                  <code>{accepts ?? "unknown"}</code>
                </td>
              </tr>
              <tr>
                <th scope="row">Tips in the demo API</th>
                <td>{tips.length}</td>
              </tr>
            </tbody>
          </table>

          {error ? (
            <p className="notice error">
              The demo API is not available: {error}. The page still renders, with
              an empty list.
            </p>
          ) : null}

          <ul className="links">
            {tips.map((tip) => (
              <li key={tip.id}>
                <strong>{tip.title}</strong>{" "}
                <span className="meta">· {tip.createdAt}</span>
              </li>
            ))}
          </ul>

          <h2>Proving it renders per request</h2>
          <pre>
            <code>{`curl -s -A "curl-alpha" http://127.0.0.1:3100/legacy/gssp | grep -o "curl-alpha"
curl -s -A "curl-beta"  http://127.0.0.1:3100/legacy/gssp | grep -o "curl-beta"
curl -sI http://127.0.0.1:3100/legacy/gssp | grep -i "cache-control\\|x-rendered-by"`}</code>
          </pre>
        </>
      ) : (
        <p className="notice">
          <span className="badge">not available in a static export</span>{" "}
          <code>getServerSideProps</code> needs a running server, so this file
          exports it only for the <code>server</code> build. This artifact is a
          folder of files served by Nginx; open the{" "}
          <code>server</code> build on port 3100 to see the per-request render.
        </p>
      )}

      <p className="meta">
        Rendering mode at build time: <code>{String(process.env.RENDERING_MODE)}</code> ·{" "}
        Demo API: <code>{DEMO_API_URL}</code>
      </p>
    </>
  );
}
