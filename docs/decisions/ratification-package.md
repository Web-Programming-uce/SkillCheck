# Ratification package: ADR-0003 to ADR-0007

- **Status:** OPEN — no approver has signed, so all five records remain `PROPOSED`.
- **Prepared:** 2026-12-15 · **Jira:** WP-135 (SK-105) · **Branch:** `docs/WP-135-adr-ratification-rendering-strategy`
- **Prepared by:** José Cuadro (SK-105 owner)
- **Rule applied:** [Decisions index](README.md) — "A record is approved only when its own status says so and the required owners have signed off. `PROPOSED` is not approval, and a row in the register is not evidence of a decision."
- **Required owners:** [Master Specification §10.1 team approval register](../requirements/SkillCheck_Master_Specification.md).

## 1. Why the five records are still proposed

The same reason applies to all five: **the review meeting has not taken place and no approver has signed.** The decisions are implemented and evidenced on `develop`, but the author of a record cannot accept it, so every status line stays `PROPOSED` and states that reason.

| ADR | Decision in one line | Implementation evidence on `develop` | Still missing |
| --- | --- | --- | --- |
| [ADR-0003](ADR-0003-backend-architecture.md) | Java 21 + Spring Boot core; hexagonal in `attempt` and `evaluation`, layered CRUD elsewhere | `apps/api/core/.../attempt`, `.../evaluation`, gateway module, domain and service tests | Technical team signature; domain-versus-JPA split and ArchUnit are still open questions |
| [ADR-0004](ADR-0004-client-architecture.md) | Vite React CSR product, Astro site, Capacitor and Tauri shells, Next.js rendering lab | `apps/web/src/challenges/`, `apps/mobile/`, `apps/desktop/src-tauri/`, `apps/rendering-lab/` (SK-101 to SK-104) | Technical team signature; Module Federation is still not implemented |
| [ADR-0005](ADR-0005-identity-and-security.md) | Keycloak + Google OIDC, gateway CORS and rate limit, CSP in Nginx and Tauri | `infra/keycloak/`, `core/security/`, gateway CORS and rate-limit tests, `infra/nginx/web.conf` | Technical/Security signature; Google IdP, Cloudflare and client login are not implemented |
| [ADR-0006](ADR-0006-data-and-ai.md) | Four datastores, Qdrant RAG, provider-independent AI adapters | `infra/compose.yaml`, `infra/compose.datastores.yaml`, Mongo/Qdrant init, `evaluation` ports and adapters | Technical/AI signature; no real STT/LLM provider and no embedding pipeline yet |
| [ADR-0007](ADR-0007-networking.md) | Gateway, REST/WSS/webhooks, Nginx edge, ALB target | gateway routes and tests, `infra/nginx/*`, core `realtime/` and `billing/` | Architecture signature; AWS ALB, GraphQL/gRPC/SOAP and the cross-replica event channel are not implemented |

Two records also carry administrative progress that does not change their status:

- **ADR-0004:** the open question "ratify `apps/rendering-lab` and assign an owner and Jira ticket" is resolved on the administrative side — owner José Cuadro, Jira WP-125 (scaffold), WP-132 (SSR/SSG), WP-133 (ISR/CSR), WP-134 (Jamstack and Pages Router), WP-136 (E2E). Ratifying the module itself is still part of the meeting.
- **ADR-0003:** the evidence section predates the Sprint 4 gateway work but still matches the code on `develop`.

## 2. Agenda for the 45-minute review

| Minutes | Item |
| --- | --- |
| 0-5 | Rule and quorum: who signs each record (section 3), how an amendment is recorded |
| 5-12 | ADR-0003 Backend architecture: hexagonal scope, domain/JPA trade-off, ArchUnit |
| 12-19 | ADR-0004 Client architecture: CSR product, rendering lab, Module Federation decision |
| 19-26 | ADR-0005 Identity and security: Keycloak, Google OIDC, MFA for `ADMIN`, token storage |
| 26-33 | ADR-0006 Data and AI: four stores, providers and credits, Redis pub/sub |
| 33-40 | ADR-0007 Networking: gateway, WebSocket fan-out, ALB budget gate, Week 4 protocol owners |
| 40-45 | Record the verdicts below and open the follow-up pull request |

Each verdict is `ACCEPT`, `AMEND` or `REJECT`. `AMEND` must name the change; a silent edit of the decision text is not an amendment.

## 3. Signature sheet

| ADR | Required decision owner (Master §10.1) | Verdict | Name | Date |
| --- | --- | --- | --- | --- |
| ADR-0003 | Technical team | PENDING | — | — |
| ADR-0004 | Technical team | PENDING | — | — |
| ADR-0005 | Technical/Security reviewers | PENDING | — | — |
| ADR-0006 | Technical/AI reviewers | PENDING | — | — |
| ADR-0007 | Architecture reviewers | PENDING | — | — |

## 4. What to change when the meeting closes

1. The `Status` line of each record: `PROPOSED` becomes `ACCEPTED (dd Month yyyy)` or `AMENDED (dd Month yyyy)` plus the amended text.
2. The `Status` column of the [decisions index](README.md).
3. The **ADR availability** paragraph of [Master §10.1](../requirements/SkillCheck_Master_Specification.md).
4. `docs/sprint-4/evidence/SK-105.md`: append the signed verdicts and the date.
5. Any `AMEND` verdict becomes its own commit on a `docs/WP-xxx` branch, not a silent rewrite of the decision.

## 5. What is already true and does not depend on the meeting

- `apps/rendering-lab` exists on `develop` and implements SSR, SSG, ISR, CSR, Jamstack and one Pages Router route, with evidence in `docs/sprint-4/evidence/SK-101.md` to `SK-104.md`.
- The route-to-mode table, with where each route runs, when its HTML is generated and how it is updated, is in [rendering strategy](../architecture/rendering-strategy.md).
- No document in this repository claims a status that no one signed.
