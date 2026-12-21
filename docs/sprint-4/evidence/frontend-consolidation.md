Status: READY FOR REVIEW. Combined local validation, the published Checkout contract, and Windows DEV passed. Android native, hosted Stripe, and QA and production promotion remain pending.

# Sprint 4 frontend consolidation

Branch `fix/sprint-4-frontend-consolidation`, based on `d748da5d48e6e085d4cd943d529f25f27f1e7719`.

The browser audit used the React client, Spring Core, Spring Gateway, Keycloak, and a disposable PostgreSQL copy on localhost. The public site ran separately in Astro. All accounts and recordings used synthetic data. Playwright fixtures exercised Checkout states with the Stripe destination intercepted.

## Screen inventory and findings

| Screen or state | Finding and correction | Validation |
| --- | --- | --- |
| Catalog and cards | Practice buttons followed description length. Cards now align their primary action. The language control sits beside the list it filters. The existing waveform and banner colors are shared tokens. | Real catalog, anonymous and USER |
| Sign-in and registration | The buttons referenced missing legacy classes. A shared card, fields, and status indicators now provide a clear keyboard path to the identity provider. | Real DEV forms and provider redirect, registration and PKCE in integration |
| Main navigation | Mobile preferences occupied a separate row, links lacked an active state, and route focus drew an outline around the page. The shell now groups navigation and theme controls, exposes the current page, and keeps the skip link and route focus. | Browser keyboard checks and both native roles |
| Recording, consent, timer, and playback | Local CSS governed unrelated routes. The recording panel now uses shared surfaces and feedback, a responsive timer, a full-width audio control, and consistent actions. | Browser synthetic microphone, short-recording confirmation, upload and scoring. Windows recording and playback captured |
| Results | The total competed with individual criteria for emphasis. A dedicated score card distinguishes the total and rank from the breakdown, advice, and collapsible methodology. | Real persisted result and score ring with synthetic content |
| History | Filters and page controls lacked the product styles. Same-time attempts could have identical accessible names. Each result has one link with a list position, challenge, timestamp, and status. Active challenge titles come from the catalog when available. | Real history and fixture regression with same-time attempts |
| Personal panel | Metrics, trends, and language data used inconsistent spacing and hierarchy. Shared metric cards, explicit empty feedback, and labeled tables organize the summary. | Real USER summary and fixture empty summary |
| ADMIN panel and challenge management | Filters, table actions, forms, and modals reused recording classes. The panel now shares metrics with the personal view. Challenge actions identify the associated row. Dialogs use standard fields, Spanish option labels, and validation after edits or submission. | Real ADMIN panel, list, create form, and deactivation confirmation. Keyboard dismissal restores focus and saving an empty form exposes the field errors |
| Profile and preferences | Profile and plan information ran together. The account, plan, and preferences now have separate surfaces and shared validation feedback. | Real profile and Premium entry. Existing preference tests |
| Premium demo | Plan feedback now uses consistent notices, retry controls, and progress indicators. | Real inactive plan and unavailable endpoint. Fixture checkout, returning session, pending and confirmed plan, and rejected destination |
| Notifications, errors, and offline | The offline badge and notification area had unrelated placement. Notices now use the same surfaces and account for safe-area insets. Missing and forbidden pages use the shared page header and card. | Real forbidden and missing routes, simulated browser disconnection and reconnection, fixture HTTP 503 retry |
| Astro public site | Public chrome now shares the app's brand, navigation, field, button, link, and card styles. Decorative waveform bars shrink at 360 px. | Four routes, six widths, both themes, keyboard, and Axe |

The reusable app patterns are in `apps/web/src/shared/components/PageElements.tsx`. `packages/ui` provides brand and link styles, the catalog banner palette, existing controls and overlays, and the multiline `TextArea`. The recording stylesheet was removed after its rules were migrated to the feature markup. The source diff is scoped to the React client, Astro, shared UI, contrast checks, and regression tests. The academic labs retain their existing code and their own checks.

## Verification

| Check | Result |
| --- | --- |
| `pnpm install --frozen-lockfile` with pnpm 12.25.1 | PASS |
| `mvn -B -ntp -f apps/api/pom.xml package -DskipTests` | PASS, Core and Gateway JARs built for the standalone integration environment |
| `pnpm check` | PASS, repository validation and workspace lint, typing, tests, builds, and Cargo check. Web Vitest 323 passed and UI Vitest 63 passed |
| Web and UI Vitest coverage | PASS, 73.95% web line coverage and 97.04% shared UI line coverage, above the existing thresholds |
| `pnpm --filter @skillcheck/tests e2e` with test fixtures | PASS, 42 desktop and mobile Chromium tests |
| `E2E_TARGET=integration pnpm --filter @skillcheck/tests e2e` | PASS, 2 real DEV journeys. The first run reported HTTP 403 on attempt creation. The disposable gateway accepted the Vite origin after setting its exact DEV allowlist, then registration, upload, scoring, history, and ADMIN access passed |
| `SITE_PREVIEW_EXTERNAL=1 pnpm --dir tests exec playwright test -c site/playwright.config.ts` | PASS, 7 tests against the built static site. Exercises all four public routes at 360, 390, 768, 1024, 1280, and 1920 px in both themes |
| `pnpm --filter @skillcheck/audio-wasm build:wasm` | PASS, generated locally from the locked Rust dependencies |
| `pnpm --filter @skillcheck/desktop build:exe --debug --config <local-overlay>` | PASS. Real Tauri application with WebView2 159.0.4402.55 on Windows build 26200 |
| `cargo test --locked --manifest-path apps/desktop/src-tauri/Cargo.toml --lib` | PASS, 7 tests |
| Visual matrix and Axe | PASS, 288 captures, zero horizontal overflows, and 96 WCAG 2.1 A/AA scans with zero violations. The six-width matrix includes the public site and offline feedback |
| `node scripts/check-contrast.mjs` | PASS, 38 text pairs and 27 control pairs per theme. Minimum 4.79:1 for text |
| `python scripts/check_native_permissions.py` and `git diff --check` | PASS, all 13 CSP and permission checks and a clean whitespace check |

The Windows run used a 1200 × 800 CSS-pixel native window. Playwright connected to the packaged WebView2 and verified external-browser OAuth return for USER and ADMIN, the USER role restriction, synthetic microphone capture and playback, actual audio upload and scoring, history, profile, Premium, sign-out, ADMIN screens, and keyboard focus after the create dialog.

### Windows follow-up with Google Chrome as the system browser

The DEV retest ran on December 17, 2026 local time. Windows reported `ChromeHTML` for HTTP and HTTPS. In each run, the loopback observer received a top-level authorization request with the Google Chrome client hint before Playwright navigated to the provider. Playwright then opened that same authorization request in a disposable Chrome 159.0.8154.107 context and performed the synthetic sign-in. This separated evidence of the default-browser launch from automation of the login form. Playwright inspected the disposable browser context and the app's dedicated WebView2 endpoint.

| Role | System browser | Callback and session | Role check |
| --- | --- | --- | --- |
| USER | PASS, Chrome 159 identified on the initial OAuth navigation | PASS, dynamic IPv4 loopback callback, token exchange, and authenticated `/me`, each HTTP 200 | Personal panel visible. Challenge administration shows the access-denied screen |
| ADMIN | PASS, Chrome 159 identified on the initial OAuth navigation | PASS, dynamic IPv4 loopback callback, token exchange, and authenticated `/me`, each HTTP 200 | Aggregate panel and challenge administration visible |

Both authorization requests used the `skillcheck-windows` client and the authorization-code flow with PKCE S256, state, and nonce. Each role started with a fresh WebView2 profile. The 12 native screenshots cover sign-in and role-specific screens in both themes at 1200 × 800 CSS pixels. The review confirmed Poppins, legible headings, visible active navigation and zero horizontal overflow. Two additional screenshots show the Keycloak login form before entry of synthetic credentials. The sanitized outcomes and screenshot inventory are in `windows-chrome-oauth/runtime.json`.

The ADMIN screenshot exposed a synthetic aggregate average displayed as `55.333333333333336`. The ADMIN dashboard now formats the value as `55,33` with up to two decimal places and keeps the unavailable state for a missing value. The adjustment is limited to presentation. The real-DEV browser follow-up and its four light and dark captures at 360 and 1200 px are recorded in `windows-chrome-oauth/score-format.json`. The application was rebuilt after the presentation change.

| Follow-up check | Result |
| --- | --- |
| `pnpm --filter @skillcheck/web run check` | PASS, lint, TypeScript, 324 Vitest tests, and production build. This includes the new aggregate-score display regression |
| `cargo test --locked --manifest-path apps/desktop/src-tauri/Cargo.toml --lib` | PASS, 7 native OAuth tests |
| `python scripts/check_native_permissions.py` | PASS, all 13 native permissions and CSP checks |
| Windows DEV executable rebuild | PASS with the formatted dashboard and the existing DEV OAuth and CSP configuration |

## Local evidence

Artifacts live under the Git-ignored directory `docs/sprint-4/evidence/frontend-consolidation.tmp/`. The 276 unique baseline captures cover 23 screens and the 288 final captures include offline feedback. Each browser matrix uses light and dark themes at 360, 390, 768, 1024, 1280, and 1920 CSS pixels. Axe ran at 360 and 1280 px in each theme. The browser's temporary profile and synthetic identity store were kept outside the source diff.

| Comparison | Before | After |
| --- | --- | --- |
| Catalog, aligned practice buttons | `before/public-catalog-light-1280.png` | `verified/public-catalog-light-1280.png` |
| Sign-in at 360 px | `before/login-light-360.png` | `verified/login-light-360.png` |
| History in dark mode | `before/history-dark-390.png` | `verified/history-dark-390.png` |
| Personal panel | `before-repair/panel-user-light-768.png` | `verified/panel-user-light-768.png` |
| Recording and playback | `before/playback-dark-360.png` | `verified/playback-dark-360.png` |
| Scored attempt | `before/results-dark-1280.png` | `verified/results-dark-1280.png` |
| ADMIN challenge form | `before-repair/admin-form-light-360.png` | `verified/admin-form-light-360.png` |
| Public home at 360 px | `before/site-home-light-360.png` | `verified/site-home-light-360.png` |

Use `baseline-manifest.json` to locate a baseline, `verified/matrix.json` for per-image browser metrics and Axe results, and `windows-native/runtime.json` for native checkpoints, window dimensions, and the capture inventory. Stripe fixture captures are under the Git-ignored Playwright results directory `tests/test-results/`.

## December 20, 2026 integration audit

| Reference | SHA and relationship |
| --- | --- |
| `origin/develop` | `d748da5d48e6e085d4cd943d529f25f27f1e7719`, the frontend branch base |
| `origin/qa` | `4e6529d6b236cdad500f708920322ac56410b2f1`, five commits ahead of develop. The two file differences are the coverage checker and its regression test from PR #85 |
| `origin/main` | `68e847d66121d22a2a90e5e6670465c150421e93`, promoted by PR #87 and identical to the QA file tree |

No frontend path overlaps with the changes on QA or main. The pre-integration frontend backup holds the full-index patch, four new source files, and their hash manifest under `frontend-consolidation.tmp/backup-20261220-220519/`. Its patch passed the recovery check on a clean checkout at the base SHA. The coverage synchronization is on `fix/sync-qa-coverage-floor` at the same base SHA. The two files hash to the exact QA blobs. The two Python regression tests and the five coverage-floor comparisons passed in that worktree and in a separate detached worktree containing both changes. The frontend checkout keeps its own source diff.

### Checkout contract and cross-platform changes

The official WP-142 contract includes `/g/pay/` in addition to `/c/pay/` and `/pay/`. The frontend originally rejected `/g/pay/`, and the Windows opener lacked the matching test-only pattern. The frontend now validates the exact hosted HTTPS origin, the test session identifier, and the equality of the hosted path identifier to the backend's `sessionId`. The Windows capability adds the single `/g/pay/cs_test_*` path under the same origin. OAuth and the CSP directives retain their existing configuration. The test suite covers the added path, a different session identifier, and unauthorized destinations.

The real DEV journey posted a bodyless authenticated request through Spring Gateway and Core. A loopback provider returned a synthetic `/g/pay/` session, and Playwright intercepted that navigation before an external request. An anonymous `/me` returned HTTP 401. The simulated return with a success parameter left the authenticated plan `FREE`. The real backend processed a signed fixture webhook with HTTP 200. A subsequent authenticated `/me` confirmed `DEMO_PREMIUM`, and the screen showed the confirmed plan. The provider and payment were simulated. Evidence and 36 browser captures cover inactive, pending, and verified states at the six original widths in both themes. The 276 original and 288 consolidated captures remain available.

| Visual comparison | Reference | Final capture |
| --- | --- | --- |
| Premium at 360 px, light | `verified/premium-light-360.png` | `stripe-final-integration/inactive-light-360.png` |
| Premium at 390 px, dark | `verified/premium-dark-390.png` | `stripe-final-integration/pending-dark-390.png` |
| Confirmed Premium at 1280 px, light | `verified/premium-light-1280.png` | `stripe-final-integration/verified-light-1280.png` |
| Native ADMIN aggregate and navigation | `windows-chrome-oauth/admin-panel-dark.png` | `windows-final-integration/admin-panel-dark.png` |

Review of the affected views confirmed unchanged layout in the inactive state, clear pending and verified notices, and zero horizontal overflow in the 36 browser captures. The rebuilt Tauri app also passed both native role journeys after Windows launched Chrome. USER completed consent, synthetic capture, playback, real upload, a scored result, history, and Premium navigation. ADMIN opened challenge management and the create dialog, restored keyboard focus after Escape, and saw localized scores. The 20 native screenshots and the redacted OAuth checkpoints are in `windows-final-integration/runtime.json`. Native observation used the default Chrome request and a disposable Chrome profile for automation.

### Final local checks

| Check | Result |
| --- | --- |
| Frozen pnpm 12.25.1 install, repository checks, and `pnpm check` | PASS in the combined worktree |
| Coverage floors | PASS. Core 0.7225, Gateway 0.8986, Web 68.92%, UI 94.98%, and shared 98% remain unchanged |
| Vitest coverage | PASS. Web 325 tests and 74.98% lines. UI 63 and 97.04%. Shared 31 and 100% |
| Playwright | PASS, 42 web, 7 built Astro, and 2 real DEV integration tests. The additional real-backend Checkout journey passed |
| Maven verify | PASS, 219 Core and 16 Gateway tests, including Stripe and Redis component coverage and JaCoCo |
| Rust and WebAssembly | PASS, 7 Tauri and 2 Rust audio tests. Locked WASM build, 4 JavaScript reference tests and 1 Rust/JavaScript parity test passed |
| Native build, CSP, and permissions | PASS, Windows executable build, 13 permission and CSP checks, and the exact three-path Tauri Checkout scope |
| Contrast, focus, and accessibility | PASS, token contrast, Playwright Axe and keyboard tests, and native dialog focus restoration |
| Standalone DEV Gateway smoke | PASS, health, catalog with three public challenges, and instance endpoints returned 200 on a single Core process |
| Docker Compose and integrated services | PASS for base Compose config parsing. BLOCKED for container runtime and replica smoke because the Docker engine pipe was unavailable. Redis cache and fallback tests ran in Maven, and Sentry ran with mocked transport in Vitest and Playwright. Keycloak ran against the real DEV realm. The n8n workflow JSON and sender syntax passed static checks. Redis and n8n container execution and external Sentry delivery remain pending |
| Android | BLOCKED. SDK Platform 36 was absent from the configured and standard locations, and ADB reported zero transports |

### Remote blockers

| Run | Current finding |
| --- | --- |
| [Production CI 50195434031](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/50195434031) | Still blocked. The exact main SHA's CI failed during build-target resolution. The repository variable check still reports empty or missing `PROD_INGRESS_URL`, `PROD_OIDC_AUTHORITY`, and the three public client identifiers |
| [QA load 50190994047](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/50190994047) | The QA run failed in `search` when Maven Central returned HTTP 429 for the Spring Boot parent. A fresh local request to that POM returned HTTP 200 and local Maven verify passed. The exact QA SHA still lacks a passing load run, so runner recovery remains unverified |
| [Publish QA images 50190994008](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/50190994008) | Still blocked for the current SHA. PR #85 merged a fix branch directly into QA, and the published workflow requires an independently reviewed exact-SHA promotion from develop to QA |

## External validation

- Android native acceptance is pending. The repository requires SDK Platform 36. The usual SDK locations, SDK environment variables, and Gradle SDK configuration were unavailable. ADB started successfully with zero listed transports. Mobile Chromium checks ran in browser emulation.
- Stripe hosted Checkout and AWS acceptance remain external to the local audit. The browser exercised the real DEV unavailable state and covered the return and plan-verification states with Playwright fixtures.
- Docker validation was blocked by the unavailable Windows Docker engine. The integration runs used standalone local services.
- Vite reports that the main web chunk exceeds its 500 kB advisory threshold. The final build completes successfully.
