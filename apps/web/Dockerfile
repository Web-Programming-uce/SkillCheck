FROM rust:1.100.1-bookworm AS audio-wasm
WORKDIR /audio-wasm
RUN rustup target add wasm32-unknown-unknown
RUN cargo install wasm-pack --version 0.15.1 --locked
COPY packages/audio-wasm/Cargo.toml packages/audio-wasm/Cargo.lock ./
COPY packages/audio-wasm/src/lib.rs ./src/lib.rs
RUN wasm-pack build --target web --release --out-dir generated --out-name audio_wasm -- --locked

FROM node:24-bookworm-slim AS build

WORKDIR /workspace
RUN corepack enable
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/web/package.json ./apps/web/package.json
COPY packages/audio-wasm/package.json ./packages/audio-wasm/package.json
COPY apps/rendering-lab/package.json ./apps/rendering-lab/package.json
COPY apps/mobile/package.json ./apps/mobile/package.json
COPY apps/desktop/package.json ./apps/desktop/package.json
COPY packages/ui/package.json ./packages/ui/package.json
COPY packages/shared/package.json ./packages/shared/package.json
RUN pnpm --filter @skillcheck/web install --frozen-lockfile

COPY apps/web/index.html apps/web/tsconfig.json apps/web/vite.config.ts ./apps/web/
COPY apps/web/build-environment.ts apps/web/theme-startup.ts apps/web/android-content-policy.ts apps/web/sentry-config.ts apps/web/audio-wasm-assets.ts ./apps/web/
COPY packages/audio-wasm/src/ ./packages/audio-wasm/src/
COPY --from=audio-wasm /audio-wasm/generated/ ./packages/audio-wasm/generated/
COPY apps/web/src/ ./apps/web/src/
COPY packages/ui/ ./packages/ui/
COPY packages/shared/src/ ./packages/shared/src/
ARG VITE_DEPLOYMENT_ENV=development
ARG VITE_AUTH_MODE
ARG VITE_OIDC_AUTHORITY
ARG VITE_OIDC_CLIENT_ID
ARG VITE_SENTRY_DSN
ARG VITE_BUILD_SHA
ENV VITE_API_BASE_URL=""
RUN pnpm --dir apps/web run build
RUN node --input-type=module -e 'import { sentryBuildConfig } from "./apps/web/sentry-config.ts"; process.stdout.write(sentryBuildConfig(process.env.VITE_SENTRY_DSN, process.env.VITE_BUILD_SHA)?.origin ?? "")' > /workspace/sentry-origin

FROM nginx:1.30-alpine
# Keep the patched stable package line and apply newer OS updates when available.
RUN apk upgrade --no-cache

ARG VITE_DEPLOYMENT_ENV=development
ARG VITE_OIDC_AUTHORITY
ENV SKILLCHECK_ENV=development \
    SKILLCHECK_CSP_OIDC_ORIGIN="" \
    SKILLCHECK_CSP_WS_ORIGINS="" \
    SKILLCHECK_IMAGE_ENV=$VITE_DEPLOYMENT_ENV \
    SKILLCHECK_IMAGE_OIDC_AUTHORITY=$VITE_OIDC_AUTHORITY \
    SKILLCHECK_CSP_SENTRY_ORIGIN="" \
    NGINX_ENVSUBST_FILTER="^(SKILLCHECK_CSP_OIDC_ORIGIN|SKILLCHECK_CSP_WS_ORIGINS|SKILLCHECK_CSP_SENTRY_ORIGIN)$"
COPY --from=build /workspace/sentry-origin /etc/skillcheck-sentry-origin
COPY infra/nginx/web.conf /etc/nginx/templates/default.conf.template
COPY --chmod=755 infra/nginx/15-skillcheck-config.sh /docker-entrypoint.d/15-skillcheck-config.sh
COPY --from=build /workspace/apps/web/dist/ /usr/share/nginx/html/
EXPOSE 80
