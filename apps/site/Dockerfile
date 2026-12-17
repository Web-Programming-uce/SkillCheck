FROM node:24-bookworm-slim AS build
WORKDIR /workspace
RUN corepack enable
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/site/package.json ./apps/site/
COPY packages/ui/package.json ./packages/ui/
RUN pnpm --filter @skillcheck/site... install --frozen-lockfile
COPY apps/site/ ./apps/site/
COPY packages/ui/ ./packages/ui/
ENV ASTRO_TELEMETRY_DISABLED=1
RUN pnpm --filter @skillcheck/site build

FROM nginx:1.30-alpine
RUN apk upgrade --no-cache
COPY apps/site/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /workspace/apps/site/dist/ /usr/share/nginx/html/
EXPOSE 80
