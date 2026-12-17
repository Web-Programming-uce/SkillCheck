# Security test suite (WP-144, SK-501)

Black-box tests with `node:test` and global `fetch` against the local stack. There are no extra dependencies: Node 24 and Docker are enough.

> Run it only against environments the team owns. `lib/target-guard.mjs` checks every URL before the request and rejects any host outside `ALLOWED_TARGETS` (default `127.0.0.1,localhost`). Redirects are not followed.

## Run locally

From the repository root, in PowerShell or Bash:

```sh
docker compose -p skillcheck-dev stop      # only if the development stack uses the ports
node tests/security/stack.mjs up
node --env-file=tests/security/.env --test --test-concurrency=1 "tests/security/*.test.mjs"
node tests/security/stack.mjs down
docker compose -p skillcheck-dev start     # development stack back, data preserved
```

The guard test needs no stack: `node --test tests/security/target-guard.test.mjs`.

`.github/workflows/security-tests.yml` runs the same commands on pull requests to `develop` and on demand, and uploads the output as an artifact.

Keep `--test-concurrency=1`. The gateway limits requests per client, so files running in parallel would exhaust the limit for each other.

## What `stack.mjs` starts

Compose project `skillcheck-security`, with its own images and volumes, on ports 8080, 8081 and 8180. The realm redirects and the token issuer depend on these ports.

| File | Purpose |
| --- | --- |
| `infra/compose.yaml` | Web, gateway, load balancer, both Core replicas and PostgreSQL |
| `infra/compose.identity.yaml` | Keycloak with the DEV realm |
| `infra/compose.datastores.yaml` | Redis for the gateway rate limiter (MongoDB and Qdrant are not started) |
| `tests/security/compose.security.yaml` | Billing webhook secret for both Core replicas |

`up` creates `tests/security/.env` with random values. Git ignores that file and `down` deletes it together with the volumes of this project. `infra/.env` is never read.

## Variables

| Variable | Default | Use |
| --- | --- | --- |
| `ALLOWED_TARGETS` | `127.0.0.1,localhost` | Exact host names the suite may reach. Add QA by hand for an authorized run |
| `SECURITY_GATEWAY_URL` | `http://127.0.0.1:8081` | Gateway |
| `SECURITY_WEB_URL` | `http://127.0.0.1:8080` | Web Nginx |
| `SECURITY_KEYCLOAK_URL` | `http://127.0.0.1:8180` | DEV realm |
| `SECURITY_LEARNER_USER`, `SECURITY_LEARNER_PASSWORD` | from `stack.mjs` | Synthetic user with role USER and plan FREE |
| `SECURITY_ADMIN_USER`, `SECURITY_ADMIN_PASSWORD` | from `stack.mjs` | Synthetic user with role ADMIN |
| `BILLING_WEBHOOK_SECRET` | from `stack.mjs` | Signs the synthetic webhook events |

CSRF has no case: the API is stateless and accepts bearer tokens only.

## Open incidents

A failing case means the application does not show the secure behaviour. Record it as an incident and keep the assertion.

A case with a recorded incident carries `{ todo: "SK-501-0X: ..." }`. It still runs and still expects the secure behaviour, but its failure is reported as TODO and does not fail the workflow. **When the incident is fixed, remove the `todo` from its test** so a regression fails again. The register is in the [SK-501 evidence](../../docs/sprint-4/evidence/SK-501.md). Never add a `todo` without an incident ID.
