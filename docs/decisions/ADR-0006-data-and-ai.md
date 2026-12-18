# ADR-0006 — Data and AI

- **Status:** PROPOSED — awaiting technical/AI reviewers' ratification at the Sprint 4 review; no approver has signed yet ([written reason and signature sheet](ratification-package.md))
- **Date:** 2026-12-09
- **Decision owner:** Technical/AI reviewers (Master approval register, Section 10.1)
- **Author:** Jostin Lemache (Architect, week 3)
- **Jira:** WP-108
- **Master:** https://uce-group-webprogramming.atlassian.net/wiki/spaces/WPS/pages/295265 · [repository copy](../requirements/SkillCheck_Master_Specification.md) (R11, R19, R21, R25, A-07, A-13, Sections 6 and 7)

## Context

R11 requires at least four databases, one cache and one document store. R19, R21 and R25 require an LLM, RAG and an embeddings architecture. Learner documents and recordings are private, and retrieval must never leak another user's content. The team budget is USD 0.

## Decision

1. **Four stores with distinct roles:**

   | Store | Holds | State |
   | --- | --- | --- |
   | PostgreSQL | Users, preferences, entitlements, challenges, attempts, scores, processed webhook events | `IMPLEMENTADO` (local); Supabase `PLANIFICADO` |
   | Redis | Gateway rate-limit counters and Core catalog cache today; WebSocket coordination later | `IMPLEMENTADO` (DEV overlay: gateway and Core catalog cache) |
   | MongoDB | Extracted document text, chunk metadata, prompt/feedback versions, ingestion manifests | `IMPLEMENTADO` container; Core usage `PLANIFICADO` |
   | Qdrant | Versioned embeddings of approved global and user-private knowledge | `IMPLEMENTADO` container; Core usage `PLANIFICADO` |

   Audio is binary object storage and is **not** counted as a database (local volume today, private bucket later).
2. **Least-privilege networks:** stores live on internal networks; the gateway joins only the `cache` network and reaches Redis and no other store; each store has its own credentials.
3. **RAG access control:** Qdrant has keyword payload indexes on `owner_id`, `visibility`, `review_status` and `language`; every search must apply the ownership/visibility filter **before** the vector search, never after. Retrieved text is untrusted data.
4. **Provider-independent AI:** speech-to-text and clarity are ports (`SpeechToTextPort`, `ClarityEvaluatorPort`). Today `FakeSpeechToTextAdapter` and `RuleBasedClarityEvaluator` run at USD 0. A paid provider adapter needs budget approval first.

## Alternatives considered

- **PostgreSQL only (pgvector, JSONB, unlogged tables):** fewer services, but does not meet R11 (four databases including cache and document).
- **Vector search with post-filtering:** simpler queries, but leaks private results into candidates and breaks the ACL rule.
- **Direct calls to one AI vendor:** faster to start, but vendor lock-in and no USD 0 demo path.

## Consequences

- **Positive:** each store has a real job; private retrieval is enforced by design; AI providers are replaceable; demos run without cost.
- **Negative:** four stores to operate and back up; cross-store consistency needs events and retries; fake AI results cannot support quality claims.

## Evidence on `develop`

- `infra/compose.yaml` (PostgreSQL, `audio-data` volume), `apps/api/core/src/main/resources/db/migration/`
- `infra/compose.datastores.yaml`, `infra/datastores/mongo-init.js`, `infra/datastores/qdrant-init.sh`, `infra/datastores/README.md`, `tests/smoke/smoke_datastores.py` — WP-106, PR #28
- `apps/api/gateway/.../RateLimitConfiguration.java` (Redis consumer) — WP-105, PR #29
- `apps/api/core/.../evaluation/application/port/out/` and `adapter/out/stt`, `adapter/out/clarity` — WP-97
- Not present: Core use of Redis, MongoDB or Qdrant; embedding pipeline; real STT/LLM provider

## Acceptance / sign-off

Still `PROPOSED` on 2026-12-15. The four datastore categories, the Qdrant initialisation and the provider-independent evaluation ports are implemented and evidenced on `develop`, but the review has not taken place and no AI reviewer has signed; [the decisions index](README.md) does not allow the author to accept a record, so the status is not changed here.

| Role (Master §10.1) | Verdict | Name | Date |
| --- | --- | --- | --- |
| Technical/AI reviewers | PENDING | — | — |

Agenda, signature sheet and the exact edits to apply after the meeting: [ratification package](ratification-package.md).

## Open questions

- Embedding model and version naming (to be confirmed).
- Which provider and credits fund real STT/LLM (Master §7.1, USD 0 gate).
- Whether Redis becomes the pub/sub channel for cross-replica WebSocket events (see ADR-0007).
