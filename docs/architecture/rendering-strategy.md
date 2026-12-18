# Rendering strategy

- **Document status:** `PROPUESTO` — the route table below describes code that exists on `develop`, but the document is not an accepted decision until [ADR-0004](../decisions/ADR-0004-client-architecture.md) is ratified. No approver has signed; the written reason and the signature sheet are in the [ratification package](../decisions/ratification-package.md).
- **Jira:** WP-108 · **Author:** Jostin Lemache (Architect, week 3) · **Updated:** WP-135 (SK-105, 2026-12-15)
- **Related decision:** [ADR-0004 Client architecture](../decisions/ADR-0004-client-architecture.md) (PROPOSED)
- **Master:** [Section 1.2 OPT-01 and Section 5.2](../requirements/SkillCheck_Master_Specification.md)
- **Academic traceability:** [University compliance matrix](../requirements/university-compliance-matrix.md) (rows U2-SSR, U2-ISR and related Unit 2 rows; WP-118)
- **Router comparison:** [App Router vs Pages Router](../rendering/app-vs-pages.md) (SK-104)

State labels: `IMPLEMENTADO` = present on `develop` (path given) · `PLANIFICADO` = in the Master or a Jira task, not in the code yet · `PROPUESTO` = proposal that still needs team ratification.

## 1. Route by route: mode, host and refresh

One row per route that exists or is planned. "Where it runs" is the process that produces or serves the HTML, which is what decides whether a mode is possible inside the Capacitor and Tauri shells at all.

| Route | Mode | Where it runs | When the HTML is generated | How it is updated | State | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| `/` (lab index) | Static shell | Build output, served by `next start` or Nginx | Once, at build time | Rebuild | `IMPLEMENTADO` | SK-101, SK-102 |
| `/ssr/headers` | **SSR** | Node.js `next start` on port 3100, per request | On every request (`force-dynamic`, reads `headers()`) | Nothing is cached: each request fetches the demo API with `cache: no-store` and re-renders | `IMPLEMENTADO` | SK-102 |
| `/ssg/[slug]` (three slugs) | **SSG** | Build output, served by `next start` or by Nginx after `next build` | Once, at build time (`generateStaticParams`, `dynamicParams = false`) | Rebuild and redeploy only; `revalidate = false` means no runtime regeneration | `IMPLEMENTADO` | SK-102 |
| `/isr/[id]` | **ISR** | Node.js runtime plus its ISR cache | At build time, then again in the background | `revalidate = 10` (time window) or `POST /api/revalidate` calling `revalidatePath` (on demand); the stale page is served while the new one renders | `IMPLEMENTADO` | SK-103 |
| `/csr` | **CSR** | Browser | Shell at build time; the tips arrive as JSON | TanStack Query refetches in the browser; the HTML never contains a tip | `IMPLEMENTADO` | SK-103 |
| `/jamstack` | **Jamstack** | Static file on Nginx (port 3101) or Node, plus the separate demo API on port 4010 | At build time for the markup | Rebuild for markup; the browser fetches live tips from the API; if the API is unreachable the page keeps the build-time snapshot | `IMPLEMENTADO` | SK-104 |
| `/legacy/gssp` | **SSR through the Pages Router** | Node.js `next start` (the export build has no `getServerSideProps`) | On every request, inside `getServerSideProps` | Per-request fetch with `cache-control: no-store`; the response carries `x-rendered-by: pages-router/getServerSideProps` | `IMPLEMENTADO` | SK-104 |
| `POST /api/revalidate` | Route Handler (not HTML) | Node.js only | Not applicable | Triggers ISR path revalidation: `401` without a token, `401` with the wrong token, `200` with the right one | `IMPLEMENTADO` | SK-103 |
| `apps/web` product SPA (all private screens) | **CSR** | Browser, Capacitor WebView and Tauri WebView | Vite shell at build time | API calls for data; redeploy for new UI; no server exists inside the native shells (see section 2) | `IMPLEMENTADO` for the catalog (`apps/web/src/challenges/`), `PLANIFICADO` for WP-99…WP-103 | SK-101 |
| `apps/site` public site | **SSG / Jamstack** with Astro | Build output on a static host or CDN | Once, at build time | Rebuild for content; APIs give live data | `PLANIFICADO` (only `apps/site/README.md` exists) | — |

### Expected behaviour, and how each one is checked

| Mode | Expected behaviour | Check that was run |
| --- | --- | --- |
| SSR | Two requests produce different HTML | Two User-Agents returned different timestamps and different cells on `/ssr/headers` (SK-102) |
| SSG | The same HTML survives restarts and a stopped API | The three `/ssg/*` pages returned `200` with the demo API down; the files are in `out/` (SK-102) |
| ISR | A stale page is served, then regenerated without a rebuild | Tip count went 5 → 5 → 5 → 6 after the window, and 4 → 5 immediately after `revalidatePath` (SK-103) |
| CSR | The HTML has no data; the browser fills it | `curl` showed the shell without tips; the browser showed loading, data (6 tips) and error states (SK-103) |
| Jamstack | Static markup, live data from a separate API, no crash when the API is down | 3 live tips with the API up; 3 build-time snapshot items and `net::ERR_CONNECTION_REFUSED` with the API down (SK-104) |
| Pages Router | The route only renders on the server | `x-rendered-by: pages-router/getServerSideProps` and `cache-control: no-store`; absent from the export build (SK-104) |

The verification method for each mode is also defined in Master §5.2. The router-level comparison required by Master §5.2 is in [App Router vs Pages Router](../rendering/app-vs-pages.md) (SK-104).

## 2. Why the authenticated product stays CSR

The Android app (Capacitor) and the Windows app (Tauri) package the **static build output** of the web app (`index.html`, JavaScript and CSS) inside the native shell and load it from a local origin such as `http://tauri.localhost` or the Capacitor WebView. There is no Node.js server inside these apps, so SSR or ISR cannot run there. A CSR single-page app gives one codebase for web, Android and Windows (Master §3.3 platform parity) and keeps the Java Spring Boot Core as the only backend (R02). The private, user-specific screens also gain nothing from search-engine indexing. For these reasons SSR and ISR are kept in an isolated lab, and SSG is used only for public content.

This is the reason ADR-0004 records and the reason the lab is a separate module: the rendering modes are an academic demonstration, not a deployment target for the product.

## 3. Proposed layout

```mermaid
flowchart LR
    subgraph P["Product"]
        WEB["apps/web<br/>Vite React CSR<br/>IMPLEMENTADO (catalog)"]
        MOB["apps/mobile<br/>Capacitor<br/>loads static build"]
        DESK["apps/desktop<br/>Tauri<br/>loads static build"]
        SITE["apps/site<br/>Astro SSG / Jamstack<br/>PLANIFICADO"]
    end
    subgraph L["Academic lab"]
        LAB["apps/rendering-lab<br/>Next.js SSR, SSG, ISR, CSR, Jamstack<br/>+ one Pages Router route<br/>IMPLEMENTADO (SK-101 to SK-104)"]
    end
    API["Core REST API<br/>IMPLEMENTADO"]
    WEB --> API
    MOB --> WEB
    DESK --> WEB
    SITE -.-> API
    LAB -.->|"demo data only"| API
```

## 4. Open questions

- Team ratification of `apps/rendering-lab` as an independent Next.js module. The module exists and has an owner and Jira tickets, but the decision itself is still `PROPOSED` with no signature; see the [ratification package](../decisions/ratification-package.md).

### Resolved since the first draft

- Whether the lab reads demo data from Core or from its own mock API: it uses its own in-memory API (`apps/rendering-lab/demo-api/server.mjs`, port 4010), so the lab never becomes a second product backend.
- Which Next.js router each demonstration uses (Master §5.2 asks to document it): the App Router carries every mode and one Pages Router route (`/legacy/gssp`) proves the difference. Documented in [App Router vs Pages Router](../rendering/app-vs-pages.md); the product decision stays open because the product does not use Next.js.
