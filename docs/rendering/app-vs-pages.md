# App Router vs Pages Router

- **Jira:** WP-134 (SK-104) · **Branch:** `feat/WP-134-rendering-jamstack-pages-router`
- **Lab:** [`apps/rendering-lab`](../../apps/rendering-lab/README.md) · **Evidence:** [SK-104](../sprint-4/evidence/SK-104.md)
- **Related:** [rendering strategy](../architecture/rendering-strategy.md) · [ADR-0004 client architecture](../decisions/ADR-0004-client-architecture.md)

Next.js ships two routers. The lab uses the **App Router** for every rendering
mode (SSR, SSG, ISR, CSR, Jamstack) and keeps **one Pages Router route** to show
the difference in the same build and the same repository.

## 1. Comparison

| Aspect | App Router (`app/`) | Pages Router (`pages/`) | Seen in the lab |
| --- | --- | --- | --- |
| Unit of routing | One **folder** per segment, with special files (`page.tsx`, `layout.tsx`, `route.ts`) | One **file** per route (`legacy/gssp.tsx` → `/legacy/gssp`) | `src/app/**` and `src/pages/legacy/gssp.tsx` |
| Server data fetching | `async` Server Components that `await` the data source directly | Data functions: `getServerSideProps`, `getStaticProps`, `getStaticPaths` | `await fetchTips()` in `app/ssg/[slug]/page.tsx` vs `getServerSideProps` in `pages/legacy/gssp.tsx` |
| HTML per request | Any dynamic page; `headers()`, `cookies()` or `no-store` make it dynamic | `getServerSideProps` only | `/ssr/headers` (App) and `/legacy/gssp` (Pages) |
| HTML at build time | Static rendering; `generateStaticParams` enumerates dynamic routes | `getStaticProps` (+ `getStaticPaths` for dynamic routes) | `/ssg/[slug]` and `/jamstack` (App) |
| Default caching of `fetch` | Not cached by default in Next 15/16; the page opts in with `next: { revalidate }` or `cache: "force-cache"` | There is no per-`fetch` cache: the page-level data function decides (`getStaticProps` = build time, `getServerSideProps` = every request) | `force-cache` in `lib/articles.ts`; `revalidateSeconds` in `lib/demo-api.ts` |
| Route segment config | `export const dynamic`, `revalidate`, `fetchCache`, `runtime` | `getStaticProps.revalidate`, `export const config = { runtime }` | `revalidate = 10` in `isr/[id]/page.ssr.tsx` |
| Layouts | Nested `layout.tsx` files that persist across navigation and do not re-render | `_app.tsx` plus composition inside each page; no nested layouts | `app/layout.tsx` + `pages/_app.tsx` (styles only) |
| Streaming | Native: `loading.tsx`, `<Suspense>`, progressive HTML | Not provided by the router; only manual client-side loading states | `app/csr/page.tsx` explains the client-side case |
| React Server Components | Yes, the default; `"use client"` marks the interactive leaves | No; pages are client React components rendered from props | `app/jamstack/live-tips.tsx` (`"use client"`) |
| Metadata | `export const metadata` / `generateMetadata` | `next/head` inside the component | `metadata` in every App page; `<Head>` in `/legacy/gssp` |
| Loading, error and not-found UI | `loading.tsx`, `error.tsx`, `not-found.tsx`, `global-error.tsx` | Hand-written in each page | `dynamicParams = false` in `ssg/[slug]` returns the 404 page |
| Dynamic segments | `[slug]`, `[...slug]` with `generateStaticParams` | `[slug]`, `[...slug]` with `getStaticPaths` | `ssg/[slug]`, `isr/[id]` |
| Static export (`output: "export"`) | Works while every route is static | Works **unless** a page uses `getServerSideProps` | Export build serves `/legacy/gssp` as a prerendered stub |
| Unit tests of a route | Server logic lives in the component, extracted into modules to test | The data function is a plain exported function, easy to call | Data access isolated in `src/lib/` for both routers |

## 2. How both routers coexist without clashes

Next.js resolves the two trees separately and rejects a duplicate route. The lab
keeps the App Router in `src/app` and the single legacy page in `src/pages`, so
`next build` prints two tables:

```text
Route (app)                     Route (pages)
┌ ○ /                           ┌   /_app
├ ○ /_not-found                 └ ƒ /legacy/gssp
├ ƒ /api/revalidate
├ ○ /csr
├ ƒ /isr/[id]
├   /ssg/[slug]  (3 static pages)
└ ƒ /ssr/headers
```

`/_app` is not a route; it is the Pages Router entry point that imports the
shared stylesheet, because `app/layout.tsx` does not apply to `pages/`.

### `getServerSideProps` in a build that has a static export

`output: "export"` refuses `getServerSideProps`, but the same file has to exist
in both builds. `next.config.ts` inlines `RENDERING_MODE` at build time, so the
page assigns the data function only in the server build:

```ts
export const getServerSideProps: GetServerSideProps<Props> | undefined =
  process.env.RENDERING_MODE !== "export" ? async (context) => … : undefined;
```

The route stays `/legacy/gssp` in both builds:

| Build | Route table | Behaviour |
| --- | --- | --- |
| `RENDERING_MODE=server` | `ƒ /legacy/gssp` | Rendered per request, `cache-control: no-store` |
| `RENDERING_MODE=export` | `○ /legacy/gssp` | Prerendered once, states that the data function needs a server |

This is a lab compromise, not a general recommendation: a real application that
must be exported statically does not use `getServerSideProps` at all.

## 3. When to use which

| Situation | Choice |
| --- | --- |
| New code in this lab or a new Next.js application | **App Router**: layouts, streaming, Server Components and the current documentation |
| A route that must render per request with the Pages Router data contract | Pages Router with `getServerSideProps` |
| A mostly static site with a few live blocks | Static export + client component, as in `/jamstack` |
| Existing Pages Router application | Keep it; both routers can run in the same build during a migration |
| SkillCheck product | Neither: the product stays Vite CSR, as decided in [ADR-0004](../decisions/ADR-0004-client-architecture.md) |

## 4. References

- Next.js documentation — App Router: <https://nextjs.org/docs/app>
- Next.js documentation — Pages Router: <https://nextjs.org/docs/pages>
- Next.js documentation — static exports: <https://nextjs.org/docs/app/guides/static-exports>
