#!/usr/bin/env bash
# Create the private QA environment file on the host. Run as root, once.
# Usage: init-env.sh <app-host> <auth-host> <commit-sha>
set -euo pipefail

file=${QA_ENV_FILE:-/opt/skillcheck/.env.qa}
[ "$#" -eq 3 ] || { echo "usage: $0 <app-host> <auth-host> <commit-sha>" >&2; exit 2; }
[ ! -e "$file" ] || { echo "$file already exists; not overwritten" >&2; exit 1; }

secret() { openssl rand -hex 24; }
umask 077
cat > "$file" <<ENV
QA_APP_HOST=$1
QA_AUTH_HOST=$2
SKILLCHECK_BUILD_SHA=$3
POSTGRES_DB=skillcheck_qa
POSTGRES_USER=skillcheck_qa
POSTGRES_PASSWORD=$(secret)
KEYCLOAK_DB_NAME=keycloak_qa
KEYCLOAK_DB_USER=keycloak_qa
KEYCLOAK_DB_PASSWORD=$(secret)
KC_ADMIN_USERNAME=qa-realm-admin
KC_ADMIN_PASSWORD=$(secret)
QA_USER_USERNAME=qa-user@skillcheck.test
QA_USER_PASSWORD=$(secret)
QA_ADMIN_USERNAME=qa-admin@skillcheck.test
QA_ADMIN_PASSWORD=$(secret)
ENV
chmod 600 "$file"
echo "created $file"
