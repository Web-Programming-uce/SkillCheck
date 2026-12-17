# syntax=docker/dockerfile:1

# Build context is the repository root so the pnpm workspace and the lockfile
# are available:
#   docker build -f apps/rendering-lab/Dockerfile --target runtime .

FROM node:24-bookworm-slim AS deps
WORKDIR /workspace
RUN corepack enable
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/rendering-lab/package.json ./apps/rendering-lab/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY apps/mobile/package.json ./apps/mobile/package.json
COPY apps/desktop/package.json ./apps/desktop/package.json
COPY apps/ui-labs/package.json ./apps/ui-labs/package.json
COPY packages/ui/package.json ./packages/ui/package.json
COPY packages/shared/package.json ./packages/shared/package.json
COPY tests/package.json ./tests/package.json
RUN pnpm --filter @skillcheck/rendering-lab install --frozen-lockfile

FROM deps AS source
COPY apps/rendering-lab ./apps/rendering-lab

FROM source AS build-server
ENV RENDERING_MODE=server \
    NEXT_TELEMETRY_DISABLED=1
RUN pnpm --dir apps/rendering-lab run build

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3100 \
    HOSTNAME=0.0.0.0 \
    NEXT_TELEMETRY_DISABLED=1
# `output: "standalone"` traces the monorepo root, so the server entrypoint is
# nested under the workspace path.
COPY --from=build-server /workspace/apps/rendering-lab/.next/standalone ./
COPY --from=build-server /workspace/apps/rendering-lab/.next/static ./apps/rendering-lab/.next/static
COPY --from=build-server /workspace/apps/rendering-lab/public ./apps/rendering-lab/public
EXPOSE 3100
CMD ["node", "apps/rendering-lab/server.js"]

FROM source AS build-export
ARG NEXT_PUBLIC_DEMO_API_URL=http://localhost:4010
ENV RENDERING_MODE=export \
    NEXT_PUBLIC_DEMO_API_URL=$NEXT_PUBLIC_DEMO_API_URL \
    NEXT_TELEMETRY_DISABLED=1
RUN pnpm --dir apps/rendering-lab run build

FROM nginx:1.30-alpine AS static
RUN apk upgrade --no-cache
# Jamstack server: static files only, no Node. The configuration is part of the
# repository so the response headers, caching and 404 page are reviewable.
COPY apps/rendering-lab/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build-export /workspace/apps/rendering-lab/out /usr/share/nginx/html
EXPOSE 80
