Status: PARTIAL. Local integration and a conflict-free QA promotion simulation passed. The release fixes await peer review and exact-candidate QA evidence. Production configuration and current AWS inventory remain unverified.

# Sprint 4 release readiness

Audit date: December 20, 2026, America/Guayaquil. The changes are in `fix/sprint-4-release-readiness`, based on the fetched `origin/develop`. Earlier worktrees and frontend backups were retained.

## Branches and QA promotion

| Reference | Verified SHA |
| --- | --- |
| `origin/develop` | `f2f623044f6354e963b132d3e83f857e70f4e826` |
| `origin/qa` | `4e6529d6b236cdad500f708920322ac56410b2f1` |
| `origin/main` | `68e847d66121d22a2a90e5e6670465c150421e93` |

The develop history includes coverage PR #89 and frontend PR #90. `git merge-tree --write-tree origin/qa origin/develop` completed without conflicts and produced tree `f6c23c6f8d264584f337be39680b4a57b621d201`, identical to the develop tree. The checker and regression test retained blobs `ac6c015eaddd173661ad149bd3117964760ccdfc` and `4e1684353a65477a370acddfd4a01606e74c1adf`. The five floors remain Core 0.7225, Gateway 0.8986, Web 68.92%, UI 94.98%, and Shared 98%. The two Python floor tests passed. The local release corrections are separate from that simulation and leave both coverage paths and the PR #90 frontend untouched.

[CI 50723192219](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/50723192219) passed on the fetched develop SHA, including hosted Compose, Java, web, WASM, Android and Windows build jobs. It covers the develop baseline before these local Core corrections. Publication requires a same-repository develop-to-QA promotion PR, independent approval recorded against its head, and successful CI, repository, browser, security, and load runs on the exact QA merge SHA. The required CI jobs include Real Compose integration and Integration readiness. This path can satisfy the current gate after review and execution on the new candidate. The simulation provides tree compatibility evidence.

## Corrections and incident disposition

| Incident | Finding and local disposition |
| --- | --- |
| SK-501-04 | The current Nginx configuration excludes application 503 responses from upstream failover, matching the mitigation already recorded in SK-507. Core now rejects non-printable search filters before calling the repository. A defensive unit test verifies early rejection with no database access. Exact-candidate QA availability verification remains open. |
| SK-501-05 | The sort parser now validates the field and optional direction shape before accessing individual elements. Tests cover invalid shape and reject it before repository access. |
| SK-501-06 | MVC now returns the standard error envelope and HTTP 415 for an unsupported request media type. A MockMvc regression and OpenAPI response cover the change. |
| SK-501-02 | The attempt adapter now restricts challenge eligibility to active records. A regression verifies a deactivated challenge is excluded. Existing attempts and the idempotency path retain their behavior. |
| SK-501-01, -03 and -07 | Owner-scoped auditable deletion, audio-container validation, and Redis-backed Retry-After behavior remain open for their owning scope. Full audio acceptance across platforms and real Redis rate-limit evidence remain pending. |
| DEV-404-01 and DEV-404-02 | PR #90's disambiguated history links passed Playwright for same-time attempts. Narrator announcement evidence under continuous focus remains pending. |
| SK-408-02 and ENV-02/03 | Hosted Android compilation passed for the develop SHA. Local Android SDK/device acceptance is still blocked. Windows `pnpm check` and tests passed with Cargo installed. Mocked and real catalog navigation passed in their respective environments. |
| SK-501-E1 | SK-501 and SK-507 now provide repository evidence. This audit used defensive validation tests, existing functional checks, and configuration review. |

Modified source and regression files are `ChallengeService.java`, `ChallengeCatalogAdapter.java`, `GlobalExceptionHandler.java`, `ChallengeServiceTest.java`, `ChallengeCatalogAdapterTest.java`, and `ChallengeControllerTest.java`. `docs/api/openapi.json` documents the changed behavior. The release report records the new results separately from the historical test report.

## Integration matrix and verification

| Module | Result and evidence |
| --- | --- |
| React, Tailwind, shared UI and Astro | PASS. Frozen pnpm 12.25.1 install and `pnpm check`. Vitest coverage runs passed 325 Web, 63 UI and 31 Shared tests. Line coverage was 74.98%, 97.04%, and 100%, respectively. The 42 web Playwright and 7 Astro tests passed, including accessibility, themes, and keyboard behavior. |
| Core and Gateway | PASS. Maven verify on Java 21 passed 223 Core and 16 Gateway tests and both JaCoCo gates. The OpenAPI contract suite passed again offline after the documentation change. The single-replica smoke passed health, catalog and instance checks. |
| PostgreSQL and Flyway | PASS. PostgreSQL 17.7 validated all eight migrations on the reused synthetic schema. A separate empty local database applied eight migrations and started Core successfully. |
| Redis | PASS for fail-open. Maven covered cache configuration, serialization and fallback. A real Core boot with caching enabled and Redis unavailable kept health UP and returned the catalog and search results. Redis-backed success, shared caching and expiration still need a live cache. |
| Keycloak and authorization | PASS in isolated DEV. Browser tests used real OIDC and PKCE. USER was denied ADMIN access and ADMIN opened challenge management. Native Chrome initiation, IPv4 loopback return, token exchange and authenticated identity passed for both roles. |
| Recording, scoring and history | PASS. Two real-backend Playwright journeys covered registration, login, consent, upload, scoring, history and ADMIN access. The packaged Windows USER retry captured 60.7 seconds of synthetic audio, played it back, uploaded it and showed the persisted score and history. ADMIN verified the dialog, Escape focus restoration and localized metrics. A first USER callback attempt timed out once before the successful fresh-profile retry. The timeout's cause remains unconfirmed. |
| WebSocket and REST | PASS. With an authenticated local WebSocket subscribed before upload, Gateway delivered PROCESSING and SCORED. REST converged to SCORED and React rendered the result. A fast-scoring run also reached SCORED through REST. |
| Stripe | PASS against real Core/Gateway and a loopback provider fixture. Authenticated bodyless Checkout returned the contracted test path. An anonymous profile was rejected, the return hint left the plan FREE, and the verified synthetic webhook caused an authenticated profile to confirm DEMO_PREMIUM. Hosted Checkout acceptance remains pending. |
| Sentry | PASS for local coverage. Unit sanitization and the browser's simulated transport failure and recovery passed. External receipt and alerting remain unverified. |
| n8n | Static checks passed for the three-node workflow JSON and sender syntax. The local webhook demonstration depends on the standalone n8n container. Execution and scheduling remain pending on this host. |
| Rust, WebAssembly and CSP | PASS. Locked WASM build, four reference JavaScript cases, two Rust cases and one Rust/JavaScript parity case. All 13 native CSP and permissions checks and both-theme contrast checks passed. |
| Tauri | PASS for local build, seven Rust OAuth cases, and the completed native USER and ADMIN journeys. WebView2 ran in a disposable profile and Chrome navigation was observed before completing OAuth in a separate profile. |
| Capacitor | Hosted build PASS at the develop baseline. Local APK build and device journeys were blocked by missing SDK Platform 36 and zero ADB transports. |
| Docker Compose | Base configuration parsing passed with Compose 5.7.1. Docker Engine was unavailable locally. Runtime Compose, registry-pulled smoke, containerized n8n, and two-replica acceptance remain pending locally. Hosted base-develop Compose was green. |

### Controlled local load

The verified k6 1.3.0 Windows binary ran the unchanged repository scenarios against `127.0.0.1:8081`, with the existing thresholds and a synthetic learner. These numbers characterize the isolated single-replica DEV stack.

| Scenario | Local result |
| --- | --- |
| Catalog read | PASS, 443 checks, HTTP p95 15.32 ms |
| Search | PASS, 195 checks, HTTP p95 14.17 ms |
| Attempts flow | PASS, 3 iterations and 9 checks, synthetic attempt-flow p95 69.80 ms |
| Instance balance | NOT RUN locally. The scenario requires two real replicas behind Nginx. |

The protected-branch builds and local scenarios used their existing requirements. Test output, k6 summaries, OAuth screenshots, Checkout captures and the WebSocket transcript of status labels are under the ignored `docs/sprint-4/evidence/frontend-consolidation.tmp/` directory of the primary checkout. Relevant names start with `release-`, `stripe-release-readiness/`, or `windows-release-`. Source and logs use synthetic application data.

## External blockers and AWS

| Blocker | Current determination |
| --- | --- |
| [QA load 50190994047](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/50190994047) | The historical search job failed while fetching the Spring Boot parent with HTTP 429. During this audit Maven Central served that POM with HTTP 200, local Maven verify succeeded without needing its bounded retry, and the fixed k6 profiles passed locally. Recovery on the GitHub runner still requires a green load job on the next exact candidate. |
| [QA publish 50190994008](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/50190994008) | Current QA is still the direct PR #85 merge. This SHA lacks a qualifying develop-to-QA promotion. The next reviewed promotion must satisfy the gate and produce all three image digests. |
| [PROD CI 50195434031](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/50195434031) | The resolver failed before build jobs. A read-only GitHub repository-variable check still found the production ingress, issuer and three client IDs missing or empty. |
| AWS read-only inventory | STS returned `InvalidClientTokenId`. No inventory call was possible with the current session. [SK-507](SK-507.md) records the historical QA host as EC2 `t3.large` in `us-east-1`, Ubuntu 24.04 x86_64 and 30 GB gp3, running Keycloak 26.8.2 and application commit `996008774e92b122f59a99229213b009c6eb038f`. Instance status, resources, running image versions, and volume attachment are unverified today. |

The QA path uses the reviewed candidate manifest with all three immutable image digests, validates `EXPECTED_QA_SHA` and the host platform using `infra/deploy/manifest_env.py`, and renders `infra/compose.yaml` with `infra/compose.registry.yaml`. The project name and mounted state must match the existing installation. The manifest verifier and publication workflow are QA-specific.

Production requires instructor approval after QA acceptance, a separate approved HTTPS app origin and exact HTTPS Keycloak issuer, separate public web, Android and Windows OIDC clients with PKCE S256 and matching redirect URIs, production CSP and origin allowlists, and valid JWT audience and role mapping through the ingress. The approved registry workflow must generate a production image manifest with verified digests and the inspected platform. Confirm the host identity, CPU, memory, volume capacity, private network boundaries, and stable DNS before release. Preserve private PostgreSQL, separate durable Keycloak state, private audio storage, Redis and other required datastore volumes, and plan the backup and documented recovery for each. Use approved secret storage and confirm hosted Stripe authorization, notification boundaries, and monitoring configuration independently. QA settings belong to QA.

### Rollback procedure

1. Before a supervised rollout, identify the running release and record image digests, manifest, Compose project, schema version, the mounted stores, and Keycloak configuration. Verify a recovery point for Core and Keycloak databases and the private media volume.
2. Render the previous manifest and its approved environment on the same project, validate the platform, and confirm database compatibility before reselecting the prior Web, Gateway, and Core image digests.
3. If a migration prevents a binary-only rollback, pause writes and obtain approval for restoring the consistent recovery point or applying a forward repair. Coordinate the matching database, media, and identity state.
4. After a rollback, verify TLS, discovery and issuer, application health, both replicas, USER and ADMIN authorization, an authenticated attempt and its history, and preserve the deployment evidence.

## Handoff

OpenCode can publish the separate release-readiness branch for peer review. After the corrections reach develop, simulate the promotion again and obtain independent review on the exact head. Keep the release at PARTIAL until exact-SHA QA load and publication pass and the remaining acceptance gaps are resolved. AWS and production remain pending.