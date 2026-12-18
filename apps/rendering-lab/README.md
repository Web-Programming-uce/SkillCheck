# Rendering lab (`apps/rendering-lab`)

Independent Next.js application (App Router, TypeScript) used to compare SSR,
SSG, ISR, CSR and Jamstack on the same code base. It has its own mutable demo
API and is **not** part of the SkillCheck product: nothing here ships to web,
Android or Windows.

Related issues: **SK-101** (scaffold), SK-102 (SSR/SSG), SK-103 (ISR/CSR),
SK-104 (Jamstack and Pages Router), SK-506 (E2E).

## Why two build modes

A single `next.config` cannot mix `output: "export"` with SSR and ISR. The lab
selects the mode with `RENDERING_MODE`:

| `RENDERING_MODE` | Output | Served by |
| --- | --- | --- |
| `server` (default) | `output: "standalone"` | `next start` on port 3100 |
| `export` | `output: "export"` | Nginx on port 3101 |

## Routes

`/` is a static index that documents this table and links the generated SSG
pages. SK-102 to SK-104 delivered them.

| Route | Strategy | Runs in | Delivered by |
| --- | --- | --- | --- |
| `/ssr/headers` | SSR | Server, per request | SK-102 (done) |
| `/ssg/[slug]` | SSG | Build time | SK-102 (done) |
| `/isr/[id]` | ISR | Server, revalidated | SK-103 (done) |
| `/csr` | CSR | Browser | SK-103 (done) |
| `/jamstack` | Jamstack | Static file + browser | SK-104 (done) |
| `/legacy/gssp` | SSR (Pages Router) | Server, per request | SK-104 (done) |

The App Router carries every mode; `/legacy/gssp` is the only Pages Router route.
The comparison table is in [docs/rendering/app-vs-pages.md](../../docs/rendering/app-vs-pages.md).

## One route, one file per build mode

Route segment config has to be a literal, so `force-dynamic` (server) and
`force-static` (export) cannot live in the same module. `next.config.ts`
therefore selects the files Next.js sees:

| File | Selected when | Behaviour |
| --- | --- | --- |
| `page.ssr.tsx` | `RENDERING_MODE=server` | `force-dynamic`, reads `headers()`, fetches the demo API per request |
| `page.export.tsx` | `RENDERING_MODE=export` | `force-static`, prerendered once, documents that a static export has no request headers |
| `route.ssr.ts` | `RENDERING_MODE=server` | `POST /api/revalidate`; a static export has no POST handlers, so the route simply does not exist there |
| `page.ssr.tsx` (ISR) | `RENDERING_MODE=server` | `revalidate = 10`; a static export cannot regenerate, so the export build gets a prerendered stub with `generateStaticParams` |

`pageExtensions: ["ts", "tsx", …mode suffix]` keeps the files in the repository
while each build only compiles its own. Every other route keeps the usual
`page.tsx` / `route.ts`.

## Pages Router route

`src/pages/legacy/gssp.tsx` coexists with `src/app` and appears under
`Route (pages)` in the build output. It cannot use the suffix trick: the Pages
Router takes the route from the **file name**, so `gssp.ssr.tsx` would also be a
page called `gssp.ssr`. Instead the module exports `getServerSideProps` only when
`RENDERING_MODE` is not `export`:

```ts
export const getServerSideProps: GetServerSideProps<Props> | undefined =
  process.env.RENDERING_MODE !== "export" ? async (context) => … : undefined;
```

| Build | Route | Behaviour |
| --- | --- | --- |
| server | `ƒ /legacy/gssp` | Rendered per request, `cache-control: no-store`, `x-rendered-by: pages-router/getServerSideProps` |
| export | `○ /legacy/gssp` | Prerendered stub that states the data function needs a server |

`src/pages/_app.tsx` exists only to import the shared stylesheet, because
`app/layout.tsx` does not apply to `pages/`.

## Jamstack static site

The export build is a folder of files. In Docker the `static` stage of
`apps/rendering-lab/Dockerfile` copies `out/` and `nginx.conf` onto Nginx, and
`compose.yaml` publishes it on **port 3101** next to the server build on 3100.
`nginx.conf` adds the 404 page, immutable caching for `/_next/static/`,
revalidation for HTML, `/healthz` for the compose healthcheck and security
headers.

Without Docker the same folder can be served by any static server, which is also
the proof that no Node process is involved:

```bash
RENDERING_MODE=export NEXT_PUBLIC_DEMO_API_URL=http://127.0.0.1:4010 \
  pnpm --dir apps/rendering-lab run build
python -m http.server 3101 --directory apps/rendering-lab/out
```

`/jamstack` is a file rendered by `next build` (snapshot captured at build time)
plus one client component that calls the demo API from the browser. With the API
stopped, the static part still loads and the live block falls back to the
snapshot.

## SSG content

`src/lib/articles.ts` reads `GET /api/tips` while `next build` runs and turns the
first three titles into slugs. If the demo API is not reachable (CI, a clean
machine) the module falls back to three fixed articles, so:

- the build never depends on a running service;
- `/ssg/[slug]` always has three pages;
- the page states whether the data came from `demo-api` or from `fallback`.

`dynamicParams = false` makes unknown slugs a 404 instead of an on-demand render,
and `revalidate = false` keeps the HTML frozen after the build.

## ISR and on-demand revalidation

`/isr/[id]` sets `revalidate = 10` and reads the demo API with
`next: { revalidate: 10 }`. The page is cached, then regenerated in the
background once the window expires:

1. first request caches the HTML;
2. a request after 10 s still serves the stale copy while the server regenerates;
3. the next request serves the regenerated copy.

No rebuild is involved. The requested `id` may not exist (tip ids are random per
API start), and the page always lists the current tips, which is what the
acceptance test watches.

`POST /api/revalidate` revalidates a page on demand. It needs
`REVALIDATE_SECRET` in the environment and the matching
`x-revalidate-secret` header: without the variable it answers 503, with a wrong
secret 401. `{ "id": "…" }` revalidates that page, `{}` the whole segment.

## CSR and its three states

`/csr` is a static shell: the HTML has no tips, because the data is fetched in
the browser with TanStack Query. The client component exposes the states with
`data-state` / `data-testid` hooks:

| State | Trigger |
| --- | --- |
| Loading | Reload, or a slow API response |
| Error | `?fail=1`, the Trigger error button, or a stopped demo API |
| Data | Default path with the demo API running |

`curl` shows the shell; the browser shows the tips. That difference is the
acceptance criterion for CSR.

## Run with Compose

```bash
docker compose -f apps/rendering-lab/compose.yaml up --build
```

| Service | URL | Notes |
| --- | --- | --- |
| `app` | http://localhost:3100 | Server build (SSR, ISR) |
| `site` | http://localhost:3101 | Static export served by Nginx |
| `demo-api` | http://localhost:4010 | In-memory tips API |

The Compose context is the repository root, so the pnpm workspace and the
lockfile are available to the image build.

## Run locally

```bash
pnpm install
pnpm --dir apps/rendering-lab run dev          # http://localhost:3100
node apps/rendering-lab/demo-api/server.mjs    # http://localhost:4010
```

Static export:

```bash
RENDERING_MODE=export pnpm --dir apps/rendering-lab run build
# result: apps/rendering-lab/out/
```

On PowerShell: `$env:RENDERING_MODE="export"; pnpm --dir apps/rendering-lab run build`.

## Demo API

| Method | Path | Effect |
| --- | --- | --- |
| `GET` | `/health` | Liveness and tip count |
| `GET` | `/api/tips` | List of tips |
| `POST` | `/api/tips` | Create a tip (`{ "title": "..." }`) |
| `DELETE` | `/api/tips/:id` | Delete a tip |

Data lives in memory: restarting the container resets it. That is intentional,
so a `POST` can be used to prove that SSG does not change, ISR changes after the
revalidation window, and CSR changes immediately.

CORS allows `http://localhost:3100` and `http://localhost:3101` by default;
override with `ALLOWED_ORIGINS` (comma separated).

## Environment variables

| Variable | Default | Used by |
| --- | --- | --- |
| `RENDERING_MODE` | `server` | `next.config.ts` |
| `DEMO_API_URL` | `http://127.0.0.1:4010` | Server-side fetches (SSR, SSG, ISR) |
| `NEXT_PUBLIC_DEMO_API_URL` | `http://127.0.0.1:4010` | Browser fetches on `/csr` and in the export |
| `REVALIDATE_SECRET` | unset | `POST /api/revalidate`; unset means 503 |
| `PORT` | `3100` / `4010` | App and demo API |

## Checks

```bash
pnpm --dir apps/rendering-lab run lint
pnpm --dir apps/rendering-lab run typecheck
pnpm --dir apps/rendering-lab run build
```

`rendering-lab.yml` runs lint, typecheck, the server build and the static
export on every change under this folder.

## End-to-end tests

`e2e/` holds five Playwright specs (1.58.2, the same version as `tests/`):

| Spec | Covers | Run |
| --- | --- | --- |
| `ssr.spec.ts` | Two User-Agents get different HTML from `/ssr/headers` | live |
| `csr.spec.ts` | `loading`, `data` and `error` on `/csr` with `page.route` | live |
| `isr.spec.ts` | `/isr/[id]` keeps the cached count, then regenerates a new tip | live |
| `ssg.spec.ts` | Three `/ssg/[slug]` pages served with the demo API stopped | `@api-off` |
| `jamstack.spec.ts` | `/jamstack` renders and its live block falls back to the snapshot | `@api-off` |

The suite runs twice because SSG and Jamstack have to be observed with nothing
listening on port 4010. The first run starts the lab and the demo API; the
second one starts only the lab.

```bash
# 1. the server build must exist (the CI job builds before running Playwright)
RENDERING_MODE=server pnpm --dir apps/rendering-lab run build

# 2. live run: SSR, ISR and CSR with the demo API up
pnpm --dir apps/rendering-lab run e2e

# 3. outage run: SSG and Jamstack with the demo API stopped
E2E_DEMO_API=off pnpm --dir apps/rendering-lab run e2e:api-off
```

Playwright starts `next start` on 3100 and the demo API on 4010 itself; both
ports must be free. The HTML report lands in `apps/rendering-lab/playwright-report/`
and CI uploads it as the `rendering-lab-e2e-report` artifact.

On a workstation where Playwright cannot download its own browser, point it at
an installed Chromium with `E2E_CHROMIUM_PATH=/path/to/chrome`.

## Verifying the rendering strategies

```bash
# SSR: two User-Agents, two different documents
curl -s -A "curl-alpha" http://127.0.0.1:3100/ssr/headers | grep -o "<td>curl-alpha</td>"
curl -s -A "curl-beta"  http://127.0.0.1:3100/ssr/headers | grep -o "<td>curl-beta</td>"

# SSG: served even with the demo API stopped
for slug in server-rendering-happens-on-every-request \
            static-generation-happens-once-at-build-time \
            incremental-regeneration-happens-in-the-background; do
  curl -s -o /dev/null -w "%{http_code} /ssg/$slug\n" "http://127.0.0.1:3100/ssg/$slug"
done

# SSG: an unknown slug is a 404, not an on-demand render
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3100/ssg/does-not-exist

# ISR: cache, mutate, wait for the window, request twice
curl -s http://127.0.0.1:3100/isr/first | grep -o "Tips in the API: <strong>[0-9]*"
curl -s -X POST http://127.0.0.1:4010/api/tips \
  -H "content-type: application/json" -d '{"title":"Added while ISR is warm"}'
sleep 11
curl -s http://127.0.0.1:3100/isr/first | grep -o "Tips in the API: <strong>[0-9]*"
curl -s http://127.0.0.1:3100/isr/first | grep -o "Tips in the API: <strong>[0-9]*"

# ISR on demand (server build started with REVALIDATE_SECRET=local-only)
curl -s -X POST http://127.0.0.1:3100/api/revalidate \
  -H "x-revalidate-secret: local-only" -H "content-type: application/json" -d '{}'

# CSR: the shell has no data, the browser does
curl -s http://127.0.0.1:3100/csr | grep -c "Server rendering happens"   # 0

# Pages Router: two User-Agents, two documents, and the response is not cached
curl -s -A "curl-alpha" http://127.0.0.1:3100/legacy/gssp | grep -o "<td><code>curl-alpha</code></td>"
curl -sI http://127.0.0.1:3100/legacy/gssp | grep -i "cache-control\\|x-rendered-by"

# Jamstack: the exported file answers without Node, with or without the API
python -m http.server 3101 --directory apps/rendering-lab/out &
curl -s -o /dev/null -w "%{http_code}\\n" http://127.0.0.1:3101/jamstack/
```

The build output prints the symbols used by the lab: `○` static, `●` SSG with
`generateStaticParams`, `ƒ` server-rendered on demand.

## Boundaries

- Not a workspace dependency of `apps/web`; the product does not import it.
- Generated output (`.next/`, `out/`) is ignored, never committed.
- The demo API is not deployed anywhere and holds no personal data.
