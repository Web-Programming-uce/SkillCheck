# QA environment with HTTPS and Keycloak (WP-146)

One EC2 host runs the application and its OIDC issuer. Caddy is the only public entry and obtains the Let's Encrypt certificates. This setup follows the [QA identity runbook](../QA_RUNBOOK.md). PROD is not deployed.

| Public URL | Serves |
| --- | --- |
| `https://app-52-71-152-190.sslip.io` | Web, `/api/v1` and `/ws` |
| `https://auth-52-71-152-190.sslip.io/realms/skillcheck` | Keycloak issuer |

The hostnames contain the Elastic IP. They change if the address is released.

## Files

| File | Purpose |
| --- | --- |
| `compose.qa.yaml` | Overlay for `infra/compose.yaml`: Caddy, Keycloak in production mode with its own PostgreSQL, and the application built for the QA issuer |
| `Caddyfile` | TLS ingress. Publishes only the `skillcheck` realm and its static resources. Logs omit headers, query strings and full client addresses |
| `.env.qa.example` | Variable names, without values |
| `init-env.sh` | Creates the private environment file with random passwords |
| `provision-realm.sh` | Creates the realm, clients and QA accounts, or exports the configuration |
| `realm-qa-clients.json` | Export of the live realm without users or secrets. Evidence only, not an import file |

The admin console, the master realm, client registration, the management port and both databases have no public route. Core reads the JWKS over HTTPS through Caddy on a private network and has no internet egress.

## First deployment

Requirements: Ubuntu 24.04 on x86_64 with 8 GB of memory, Docker Engine with the Compose plugin, `jq`, ports 80 and 443 open, port 22 limited to the administrator, and the repository in `/opt/skillcheck/repo` at the commit to deploy. Run from the repository root on the host:

```sh
sudo bash infra/keycloak/qa/init-env.sh <app-host> <auth-host> "$(git rev-parse HEAD)"

qa() {
  sudo docker compose -p skillcheck-qa --env-file /opt/skillcheck/.env.qa \
    -f infra/compose.yaml -f infra/keycloak/qa/compose.qa.yaml "$@"
}
qa build core-a gateway web
sudo bash infra/keycloak/qa/provision-realm.sh bootstrap
qa up -d --no-build --wait
```

`provision-realm.sh bootstrap` needs an empty Keycloak database. It creates a random temporary administrator, replaces it with the permanent one and deletes it. If it fails midway, inspect the database before removing the `skillcheck-qa_keycloak-db-data` volume. Over SSH, run long commands detached (`nohup` or `tmux`): a dropped session stops them.

## Daily operation

```sh
qa ps
qa logs --tail 100 caddy keycloak
qa stop            # keeps containers and volumes
qa up -d --no-build --wait
```

Do not use `qa down -v`: it deletes the databases and the certificates, and Let's Encrypt limits reissues.

To deploy another commit, check it out, set `SKILLCHECK_BUILD_SHA` in the environment file to its full SHA, then run `qa build core-a gateway web` and `qa up -d --no-build --wait`.

The Learner Lab stops the instance when the session ends. Containers use `restart: unless-stopped`, so they should return when the instance starts. The Elastic IP keeps the hostnames. Update the port 22 rule if the administrator's address changes.

## Secrets

All secrets live in `/opt/skillcheck/.env.qa` on the host, owned by root with mode 600. They are never copied to the repository, GitHub or chat.

| Secret | Rotation |
| --- | --- |
| `QA_USER_PASSWORD`, `QA_ADMIN_PASSWORD`, `KC_ADMIN_PASSWORD` | Set the new password with `kcadm.sh` inside the `keycloak` container, then update the file |
| `POSTGRES_PASSWORD`, `KEYCLOAK_DB_PASSWORD` | Run `\password` with `psql` inside the database container, update the file, then `qa up -d --no-build --wait` |

Changing only the file does not change an existing password. The admin CLI works only inside the container at `http://localhost:8080`. Delete its configuration file after use.

## Realm decisions

- Three public clients use Authorization Code with PKCE S256 and exact redirects. Direct grants, implicit flow and service accounts are off.
- Refresh tokens rotate with zero reuse. Tokens use RS256 and carry the `skillcheck-api` audience and `realm_access.roles`.
- Self-registration is off: the host is public and sends no verification email. The registration action of the applications therefore does not work in QA.
- The DEV realm file and its users are not used.

## Checks from outside

```sh
python tests/smoke/smoke_gateway.py --base-url "$APP" --attempts 10 --expected-catalog-size 3
python tests/smoke/smoke_edge.py --web-url "$APP" --gateway-url "$APP" --origin "$APP"
KEYCLOAK_BASE_URL="$AUTH" python tests/smoke/smoke_keycloak.py
QA_APP_URL="$APP" QA_ISSUER="$AUTH/realms/skillcheck" python tests/smoke/smoke_identity.py
```

`APP` and `AUTH` are the two public origins. `smoke_identity.py` also needs the four `QA_USER_*` and `QA_ADMIN_*` variables in the process environment. Do not run load or security tests against this host.

Results: [SK-507 evidence](../../../docs/sprint-4/evidence/SK-507.md)
