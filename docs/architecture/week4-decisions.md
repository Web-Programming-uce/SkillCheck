# Week 4 decision spikes (SK-107)

Baseline: `origin/develop` at `07989db`, 16 December 2026. Scope: the four decisions of WP-137 (WP-174 to WP-177).

This document records **recommendations and defaults**, not approvals. It changes no ADR status, no Jira workflow and no Master Specification text: the proposed Master wording below is applied by SK-409 after the decision owners in [the approval register](../requirements/SkillCheck_Master_Specification.md#101-team-approval-register) accept it. Every claim about the code carries a path that exists in this revision; a requirement without evidence for a part is listed as PARTIAL or NOT IMPLEMENTED, never as covered.

Status vocabulary used below:

| Status | Meaning |
| --- | --- |
| IMPLEMENTED | Code exists in this revision and is exercised by at least one automated check |
| PARTIAL | Part of the requirement is implemented and evidenced; the rest is explicitly listed |
| NOT IMPLEMENTED | No code satisfies the requirement; the gap is declared, not hidden |
| DEVIATION DECLARED | A default option is chosen and the gap is recorded here and in the evidence file, so nobody can read the requirement as covered |

## Summary

| Req. | Requirement (Master 1.4) | Status on this revision | Decision | Owner |
| --- | --- | --- | --- | --- |
| R04 | Microfrontends via Module Federation | NOT IMPLEMENTED | Exception declared for Sprint 4; Module Federation stays the target | Technical team |
| R05 | Cloudflare / Keycloak / CORS | PARTIAL | Keycloak, CORS and the Nginx edge are kept; Cloudflare declared not implemented | Technical/Security reviewers |
| R10 | At least four design principles with code evidence | IMPLEMENTED | Principles mapped to real classes in [Decision 4](#decision-4---r10-and-r15---wp-177) | Technical team |
| R11 | At least four databases including cache and document | PARTIAL | PostgreSQL and Redis are used by code; MongoDB and Qdrant are provisioned and validated, not used by code | Technical team |
| R15 | At least two architectures | IMPLEMENTED | Hexagonal backend and MVVM frontend mapped in [Decision 4](#decision-4---r10-and-r15---wp-177) | Technical team |
| R19 | LLM or VLM through a provider adapter | NOT IMPLEMENTED | Keep the deterministic evaluator and declare the deviation | Technical/AI reviewers |
| R21 | ACL-safe RAG | NOT IMPLEMENTED | No retrieval without the AI decision | Technical/AI reviewers |
| R25 | Versioned embeddings in Qdrant with deletion | NOT IMPLEMENTED | No embeddings without the AI decision | Technical/AI reviewers |

**Coverage rule.** "PARTIAL", "NOT IMPLEMENTED" and "DEVIATION DECLARED" are not coverage. The university report must not present R04, R19, R21 or R25 as satisfied, and must describe R05 and R11 as partial with the text below.

## Decision 1 - AI (R19, R21, R25) - WP-174

**Question.** The evaluation package ships `FakeSpeechToTextAdapter` and `RuleBasedClarityEvaluator`. Which AI path does the project take for this delivery: local Whisper, the browser Web Speech API, an approved provider credit, or a minimal RAG cut?

### What exists today

| Piece | File | Behaviour |
| --- | --- | --- |
| Speech-to-text contract | [`SpeechToTextPort.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/evaluation/application/port/out/SpeechToTextPort.java) | One method: audio bytes in, transcript plus timing out. No vendor in the signature |
| Current STT adapter | [`FakeSpeechToTextAdapter.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/evaluation/adapter/out/stt/FakeSpeechToTextAdapter.java) | Deterministic synthetic transcript; no network call, no model |
| Clarity contract | [`ClarityEvaluatorPort.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/evaluation/application/port/out/ClarityEvaluatorPort.java) | Returns main idea, example and closing sub-scores |
| Current clarity adapter | [`RuleBasedClarityEvaluator.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/evaluation/adapter/out/clarity/RuleBasedClarityEvaluator.java) | Deterministic rules over the transcript |
| Coaching tips | [`TipSelector.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/evaluation/application/TipSelector.java) | One templated tip (Spanish and English) for the weakest component |
| Scoring | [`ScoreCalculator.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/evaluation/domain/ScoreCalculator.java) | Clarity 40/35/25 and total 30/40/30, the Master A-10 weights |

A search over `*.java`, `*.ts`, `*.tsx`, `*.mjs`, `*.js` and `*.py` for `openai`, `whisper`, `gpt-4`, `anthropic` and `embedding` returns only comments, `infra/datastores/mongo-init.js`, `tests/smoke/smoke_datastores.py` and the fake adapter's own docstring. There is no LLM client, no embedding model and no vector search in the product code.

### Options considered

| Option | Cost at the USD 0 gate | Effort | Risk | Verdict |
| --- | --- | --- | --- | --- |
| Local Whisper family (for example whisper.cpp or faster-whisper) | USD 0 in API fees; CPU and RAM on the host | Model download plus a native build in CI and on three targets | Spanish accuracy unknown; a small model is slow on CI runners; packaging a model into Capacitor/Tauri is unproven | Rejected for this delivery |
| Browser Web Speech API | USD 0 to the project, but audio leaves the device to the browser vendor | Low | Chrome sends audio to Google; absent in some WebViews and in Tauri; not reproducible in Playwright | Rejected (privacy and parity) |
| Approved provider credit (the Master's pilot, `gpt-4o-mini-transcribe`) | Blocked: Section 7.1 and the budget gate in Section 9 require a named payer, a spending alarm and written approval before any paid request | Medium: one adapter plus consent, retention and cost tests | Without the approval it is an unbudgeted dependency | Cannot be enabled now |
| Minimal RAG cut (curated documents, embeddings, Qdrant search) | Needs an embedding model, so it inherits the previous row | Large: ingestion, ACL prefilter, deletion cascade, evaluation set | Implements R21 and R25 on top of an undecided embedding source | Rejected for this delivery |
| **Keep the deterministic evaluator through the existing ports** | **USD 0** | **Zero new work** | R19, R21 and R25 stay uncovered and must be reported as such | **Default** |

### Decision

**Default: keep the rules and declare the deviation.** The pipeline stays `SpeechToTextPort` + `ClarityEvaluatorPort` with the fake and rule-based adapters. No LLM, no retrieval and no embeddings are claimed.

Consequences:

- R19, R21 and R25 are **NOT IMPLEMENTED**. The product evaluates clarity with fixed rules; it does not call a language model.
- The deviation is cheap to reverse: a provider adapter is a new class behind an existing port, and the domain (`ScoreCalculator`, `FillerDetector`, `DurationScorer`, `RankMapper`) does not change. [`EvaluationWiringTest`](../../apps/api/core/src/test/java/ec/edu/uce/skillcheck/core/evaluation/config/EvaluationWiringTest.java) already proves the service is assembled from the ports.
- No consent, retention or cost surface is added, because no audio leaves the machine and no paid endpoint is called.
- MongoDB and Qdrant remain provisioned but unused, which Decision 2 handles.

**Revisit trigger (one of):** a signed funding approval naming a payer and a spending alarm; a teacher-provided credit with a documented limit; or an instructor decision that rules-only evaluation is acceptable for the final demonstration. Until one of those exists, this default stands.

### Proposed Master text (for SK-409)

After the fourth numbered step of Section 7.1, insert:

```text
**Sprint 4 coverage (16 December 2026).** The evaluation pipeline is implemented with deterministic adapters: `FakeSpeechToTextAdapter` supplies a synthetic transcript and `RuleBasedClarityEvaluator` applies fixed clarity rules. No LLM, embedding model or retrieval service is called. R19, R21 and R25 are therefore not covered in this delivery; the deviation is recorded in `docs/architecture/week4-decisions.md` (Decision 1) and the provider seam is the `SpeechToTextPort` and `ClarityEvaluatorPort` pair. Any paid provider requires the approval, payer and spending alarm described in Sections 7.1 and 9 before it is enabled.
```

Append to Section 7.2:

```text
**RAG status (16 December 2026).** R21 is not implemented: there is no ingestion pipeline, no embedding model and no retrieval call. The MongoDB collections and the Qdrant `knowledge_v1` collection exist with their access contracts, but no application code reads or writes them. R21 and R25 close together with the AI decision above.
```

Append to the coverage-status paragraph of Section 1.4:

```text
On 16 December 2026, R04, R19, R21 and R25 are not implemented, and R05 and R11 are partial; see `docs/architecture/week4-decisions.md`.
```

## Decision 2 - R11, the four stores - WP-175

**Question.** `infra/compose.datastores.yaml` starts Redis, MongoDB and Qdrant next to PostgreSQL, but the Master forbids decorative databases. Is there minimal real use, or is a deviation declared?

### What exists today

| Category | Store | Infrastructure | Application code | Automated check |
| --- | --- | --- | --- | --- |
| Relational (transactions) | PostgreSQL 16 | [`infra/compose.yaml`](../../infra/compose.yaml) | JPA repositories and Flyway migrations `V1` to `V8` under [`db/migration`](../../apps/api/core/src/main/resources/db/migration) | Unit tests in the Maven reactor; [`AttemptPostgresIT`](../../apps/api/core/src/test/java/ec/edu/uce/skillcheck/core/attempt/application/AttemptPostgresIT.java) is run explicitly against a disposable loopback PostgreSQL |
| Cache (rate limits) | Redis 7.4 | [`compose.datastores.yaml`](../../infra/compose.datastores.yaml), no published port | [`RateLimitConfiguration.java`](../../apps/api/gateway/src/main/java/ec/edu/uce/skillcheck/gateway/RateLimitConfiguration.java): Redis token bucket on `/api/v1/**`, enabled by the overlay | `RateLimitDisabledTest`, `RateLimitFailOpenTest`, `TrustedProxyKeyResolverTest` |
| Document | MongoDB 7.0 | Same overlay plus [`mongo-init.js`](../../infra/datastores/mongo-init.js) | **None**: no Java, TypeScript or Python product code mentions MongoDB | [`smoke_datastores.py`](../../tests/smoke/smoke_datastores.py): validators, indexes, TTL, least-privilege user |
| Vector | Qdrant 1.20 | Same overlay plus [`qdrant-init.sh`](../../infra/datastores/qdrant-init.sh) | **None**: no product code creates points or searches | Same smoke test: collection `knowledge_v1`, payload indexes, API key enforcement |

Two precision notes, because both are easy to overstate:

- Redis is real application code, but its **enabled** path is not exercised end to end in CI: the compose job starts the base stack, and the overlay that sets `SKILLCHECK_GATEWAY_RATE_LIMIT_ENABLED=true` is not part of it. The unit tests cover the disabled and fail-open paths, and the smoke test covers the broker, not a 429.
- MongoDB and Qdrant have **infrastructure contracts** (validated schemas, TTL, payload indexes, ACL fields) and a smoke test that asserts them. That is not application use. Nothing in `apps/api` or `apps/web` reads or writes them.

### Options considered

| Option | Effect on R11 | Effort | Risk | Verdict |
| --- | --- | --- | --- | --- |
| Build minimal real use now: Core writes document metadata to MongoDB and points to Qdrant behind an ACL filter | R11 covered by code | Large: ingestion, embedding source, deletion cascade and tests | Needs the embedding decision from Decision 1; would produce a half-built RAG with no owner | Rejected for this delivery |
| Keep the four stores, count what is used, declare the rest as a deviation | R11 partial, honestly reported | Zero new work; one follow-up issue | The two unused stores stay in the DEV stack, which the Master tolerates only if no coverage is claimed | **Default** |
| Remove MongoDB and Qdrant | Violates R11 (document and vector categories disappear) | Small | Loses the validated contracts and the prototype of R25 | Rejected |

### Decision

**Default: keep the four stores and declare the deviation.** R11 is **PARTIAL**: PostgreSQL and Redis are used by application code; MongoDB and Qdrant hold validated contracts and smoke tests but no application traffic.

Consequences:

- The four categories exist and are distinct, as A-07 asks: transactions, cache, documents, vectors. None of them is claimed as "used" without the column above.
- The decorative-database prohibition is respected by the reporting, not by deleting infrastructure: no document claims MongoDB or Qdrant are in the request path.
- The DEV overlay stays DEV-only, with no published port and no TLS, as its README states.
- Closing R11 needs one product story: an ingestion path that writes `documents`/`chunks` to MongoDB, produces versioned embeddings into `knowledge_v1`, and applies the ownership filter before search. It depends on Decision 1's revisit trigger.

### Proposed Master text (for SK-409)

Append to Section 6, after the four-row table:

```text
**Usage status (16 December 2026).** PostgreSQL carries the business transactions and Redis carries the gateway rate-limit counters, so two categories are used by application code. MongoDB and Qdrant are provisioned with validated schemas, TTL indexes, payload indexes and a smoke test, but no application code reads or writes them yet. R11 is therefore partially covered: the four categories exist and are distinct, while document and vector usage remain pending with the AI decision (Section 7). No document or vector store is presented as part of a request path.
```

In A-07, replace `No decorative databases.` with:

```text
No decorative databases: a store is claimed only when application code uses it and a check proves it; otherwise it is reported as provisioned and unused.
```

## Decision 3 - R04 and R05 - WP-176

### R04 - Module Federation

**What exists.** `apps/web` is one Vite single-page application. Its plugin list in [`vite.config.ts`](../../apps/web/vite.config.ts) contains React, Tailwind, the theme plugin, the Android content policy and the mock auth plugin; there is no federation plugin, no `remoteEntry` and no `@module-federation/*` dependency in [`package.json`](../../apps/web/package.json). Code is separated by workspace packages ([`@skillcheck/shared`](../../packages/shared) and [`@skillcheck/ui`](../../packages/ui)) and by `features/` folders, which is module **boundary** without runtime composition.

**Options.**

| Option | Effect | Effort | Risk | Verdict |
| --- | --- | --- | --- | --- |
| Adopt Module Federation now (Vite/Rspack plugin, remote entries for challenges, progress and administration) | R04 covered | Large: three remotes, a host, shared React singleton, CSP changes (`script-src` must allow the remote origin), CI and deploy per remote | RISK-03 in the Master: remote loading inside Capacitor and Tauri WebViews is unproven; the DEV edge would need a new origin | Rejected for this delivery |
| Keep the single shell and declare the exception | R04 not covered, architecture honest | Zero | The university matrix must show the gap | **Default** |
| Claim the feature folders as microfrontends | None | Zero | False claim | Rejected |

**Decision: exception declared.** R04 is **NOT IMPLEMENTED**. The module boundaries (`packages/*`, `features/*`, the separate `apps/ui-labs` and `apps/rendering-lab`) are real and reusable, but they are build-time boundaries, not remotely loaded microfrontends.

Revisit trigger: a story that adds one remote (administration is the smallest) with its host wiring, a packaged-client check on Capacitor and Tauri, and a CSP origin in [`infra/nginx/web.conf`](../../infra/nginx/web.conf).

### R05 - Cloudflare, Keycloak, CORS

**What exists.**

| Mechanism | File | Evidence |
| --- | --- | --- |
| OIDC authority | [`realm-skillcheck.json`](../../infra/keycloak/realm-skillcheck.json) | Keycloak realm with the SkillCheck client and roles, used by the identity overlay |
| Strict CORS | [`GatewayCorsConfiguration.java`](../../apps/api/gateway/src/main/java/ec/edu/uce/skillcheck/gateway/GatewayCorsConfiguration.java) | Exact origins only (HTTP, HTTPS, Tauri), no user info or path, credentials disabled, fixed header list, `/api/v1/**` only |
| Edge headers and proxy behaviour | [`infra/nginx/web.conf`](../../infra/nginx/web.conf) | CSP, `X-Frame-Options: DENY`, `nosniff`, referrer policy, 12 MB body cap, `X-Forwarded-For` trusted only from this proxy |
| Second Nginx layer | [`infra/nginx/load-balancer.conf`](../../infra/nginx/load-balancer.conf) | Upstream balancing for the two Core replicas |
| Cloudflare | **Nothing** | A repository-wide search for `cloudflare` finds only documentation and one built chunk; no zone, no WAF rule, no tunnel, no DNS configuration |

**Decision.** Cloudflare is **not implemented**. R05 is **PARTIAL**: the OIDC authority, the strict CORS filter and the Nginx edge are implemented and covered by tests (`GatewayRoutingTest` asserts the preflight and origin rules); the Cloudflare edge does not exist. Reason: the team has no Cloudflare account or zone and the budget gate is USD 0 (RISK-08 assigns cloud ownership before provisioning). The Nginx edge is the DEV substitute, not an equivalent.

Revisit trigger: a cloud owner, an account and a zone, plus a written decision to put Cloudflare in front of the Nginx layer.

### Proposed Master text (for SK-409)

Replace the R04 row of Section 1.4 with:

```text
| R04 | Microfrontends | Module boundaries exist as workspace packages and feature folders; Module Federation is not implemented and is declared as an exception in `docs/architecture/week4-decisions.md` | Architecture & platform |
```

Replace the R05 row of Section 1.4 with:

```text
| R05 | Cloudflare / Keycloak / CORS | Keycloak OIDC authority, strict gateway CORS and the Nginx edge are implemented; Cloudflare is not implemented | Security engineering |
```

In Section 4.2, replace `Module Federation enables independently maintained React microfrontends for challenges, progress and administration, composed by a React shell.` with:

```text
Module Federation is the target for independently maintained React microfrontends for challenges, progress and administration, composed by a React shell. On 16 December 2026 the shell is a single Vite build with package-level boundaries; remote composition is not implemented (R04 exception, `docs/architecture/week4-decisions.md`).
```

## Decision 4 - R10 and R15 - WP-177

**Question.** Which real class or file demonstrates each design principle, and where are the two architectures, in the `evaluation` and `attempt` packages?

### R10 - principles to code

| Principle | What it means in this code | Real evidence |
| --- | --- | --- |
| SRP | One reason to change per class: orchestration, arithmetic, copy and detection are separate | [`EvaluationService.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/evaluation/application/EvaluationService.java) orchestrates; [`ScoreCalculator.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/evaluation/domain/ScoreCalculator.java) holds the formula; [`TipSelector.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/evaluation/application/TipSelector.java) holds the tips; [`FillerDetector.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/evaluation/domain/FillerDetector.java) detects; [`RankMapper.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/evaluation/domain/RankMapper.java) maps bands |
| OCP | A new speech or clarity provider is a new adapter, not an edit to the service | [`SpeechToTextPort.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/evaluation/application/port/out/SpeechToTextPort.java) with [`FakeSpeechToTextAdapter.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/evaluation/adapter/out/stt/FakeSpeechToTextAdapter.java); [`ClarityEvaluatorPort.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/evaluation/application/port/out/ClarityEvaluatorPort.java) with [`RuleBasedClarityEvaluator.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/evaluation/adapter/out/clarity/RuleBasedClarityEvaluator.java) |
| LSP | Callers see the port contract only, so any adapter must honour the same post-conditions | [`EvaluationServiceTest`](../../apps/api/core/src/test/java/ec/edu/uce/skillcheck/core/evaluation/application/EvaluationServiceTest.java) and [`AttemptServiceTest`](../../apps/api/core/src/test/java/ec/edu/uce/skillcheck/core/attempt/application/AttemptServiceTest.java) build the services from Mockito mocks of the ports; [`EvaluationWiringTest`](../../apps/api/core/src/test/java/ec/edu/uce/skillcheck/core/evaluation/config/EvaluationWiringTest.java) boots the real context with the same abstractions |
| ISP | Narrow ports instead of one repository god-interface | `attempt`: [`AttemptPersistencePort`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/attempt/application/port/out/AttemptPersistencePort.java), [`AudioStoragePort`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/attempt/application/port/out/AudioStoragePort.java), [`ChallengeCatalogPort`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/attempt/application/port/out/ChallengeCatalogPort.java); `evaluation`: `SpeechToTextPort`, `ClarityEvaluatorPort`, [`EvaluationRepository`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/evaluation/application/port/out/EvaluationRepository.java) |
| DIP | Policy depends on abstractions; infrastructure depends inward | [`AttemptService.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/attempt/application/AttemptService.java) declares only ports; [`AttemptPersistenceAdapter.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/attempt/adapter/out/persistence/AttemptPersistenceAdapter.java), [`LocalAudioStorageAdapter.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/attempt/adapter/out/storage/LocalAudioStorageAdapter.java) and [`JdbcEvaluationRepository.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/evaluation/adapter/out/persistence/JdbcEvaluationRepository.java) implement them. `evaluation/domain` imports only `java.*`; `attempt/domain/Attempt.java` is also the JPA entity, a documented pragmatic deviation in [`backend-hexagonal.md`](backend-hexagonal.md) section 3 |
| DRY | One place for the weights, one place for the tips | `ScoreCalculator` is the only file with `0.40`, `0.35`, `0.25` and `0.30` for the score; `TipSelector` is the only file with the Spanish and English tip texts |
| KISS | Ports only where infrastructure varies | [`backend-hexagonal.md`](backend-hexagonal.md) section 1 records the deliberate scope: `attempt` and `evaluation` use ports; `challenge`, `user`, `billing`, `dashboard`, `instance`, `realtime` and `security` stay layered |
| Low coupling | Modules meet through a domain event, not a direct call | [`AttemptAudioUploadedEvent.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/attempt/domain/AttemptAudioUploadedEvent.java) is consumed by `EvaluationService`, which publishes [`AttemptStatusChangedEvent.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/attempt/domain/AttemptStatusChangedEvent.java); `EvaluationService` never calls `AttemptService` |

The dependency rule and the package tree are documented in [`backend-hexagonal.md`](backend-hexagonal.md) section 3, which states the rule, gives the `grep` command that verifies it and records that `evaluation/domain` complies while `attempt/domain/Attempt.java` keeps its JPA annotations as a documented deviation.

### R15 - two architectures

| Architecture | Where it lives | Evidence |
| --- | --- | --- |
| Hexagonal (ports and adapters) | `attempt` and `evaluation` in the Core API | `application/port/out/*` contracts, `adapter/out/*` implementations, `adapter/in/web/AttemptController` as the driving adapter; tree and rule in [`backend-hexagonal.md`](backend-hexagonal.md) |
| MVVM (view, view model/hook, service adapter) | `apps/web` features | View: [`AdminChallengesPage.tsx`](../../apps/web/src/features/admin/AdminChallengesPage.tsx) and [`ResultsPage.tsx`](../../apps/web/src/features/attempts/ResultsPage.tsx). View model: [`useAdminChallenges.ts`](../../apps/web/src/features/admin/useAdminChallenges.ts) and [`useAttemptStatus.ts`](../../apps/web/src/features/attempts/useAttemptStatus.ts) (polling plus WebSocket invalidation). Service adapter: [`shared/api/http.ts`](../../apps/web/src/shared/api/http.ts) and [`attempts/api.ts`](../../apps/web/src/features/attempts/api.ts) |
| Spring MVC adapter | Core HTTP entry points | [`AttemptController.java`](../../apps/api/core/src/main/java/ec/edu/uce/skillcheck/core/attempt/adapter/in/web/AttemptController.java) plus request/response records in the same package |

**Decision: R10 and R15 are IMPLEMENTED**, with the table above as evidence. No Master change is required; SK-409 may add the pointer below.

### Proposed Master text (for SK-409, optional)

After the "Architecture styles" paragraph of Section 4.2, insert:

```text
The principle-to-class evidence for R10 and the hexagonal/MVVM evidence for R15 are tabulated in `docs/architecture/week4-decisions.md` (Decision 4).
```

## What this document does not do

- It does not accept ADR-0003 to ADR-0007; their status stays `PROPOSED` until the owners sign the [ratification package](../decisions/ratification-package.md).
- It does not edit the Master Specification; SK-409 applies the blocks above after approval.
- It does not change any Jira status, estimate or sprint.
- It adds no dependency and no runtime behaviour, so no build, test or deployment result is claimed beyond the checks cited above.

## References

- [Master Specification, sections 1.4, 4.2, 6, 7, 9 and 10.1](../requirements/SkillCheck_Master_Specification.md)
- [Backend hexagonal architecture](backend-hexagonal.md)
- [Audio attempt flow](audio-flow.md)
- [ADR index](../decisions/README.md) and [ratification package](../decisions/ratification-package.md)
- [Datastore overlay README](../../infra/datastores/README.md)
- Evidence: [SK-107](../sprint-4/evidence/SK-107.md)
