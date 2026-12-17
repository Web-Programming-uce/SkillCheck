# SkillCheck public site

Start the standalone Astro site from a repository checkout with Node 24 and pnpm 12.25.1.

```sh
pnpm install --frozen-lockfile && pnpm --filter @skillcheck/site dev
```

Open `http://localhost:4321`. Run `pnpm --filter @skillcheck/site check` for Astro diagnostics, shared token contrast and a static build. Serve `apps/site/dist` directly or build a separate image from the repository root.

```sh
docker build -f apps/site/Dockerfile -t skillcheck-site:local .
docker run --rm -p 127.0.0.1:4321:80 skillcheck-site:local
```

The four pages are authored public content. Astro reads no account, recording, repository documentation or API data. The theme setting is stored in the public site's browser storage. The independent workflow builds the static artifact, runs desktop and mobile-sized browser checks and checks the Nginx container. No hosting or publishing is configured here.
