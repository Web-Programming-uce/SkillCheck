#!/usr/bin/env bash
# Run on the existing SkillCheck AWS private QA host.
set -euo pipefail
umask 077
[[ $EUID == 0 ]] || exit 2

here=$(cd -- "$(dirname -- "$0")" && pwd -P)
infra=/opt/skillcheck-aws/infra
state=/var/lib/skillcheck-aws/private-qa
config=$state/deployment.json
current=$state/images.env
previous=$state/previous-images.env
transaction=$state/update-in-progress.env
cert=$state/tls/server.pem
services=(core-a core-b gateway web)
variables=(CORE_IMAGE GATEWAY_IMAGE WEB_IMAGE)
exec 9>/run/lock/skillcheck-private-qa.lock
flock 9

jq -e '.environment == "QA"' "$config" >/dev/null
app=$(jq -er '.ingress | split("://")[1]' "$config")
issuer=$(jq -er '.issuer' "$config")
auth=$(jq -er '.issuer | split("/")[2]' "$config")
client=$(jq -er '.client_id' "$config")
platform=$(docker version --format '{{.Server.Os}}/{{.Server.Arch}}')
openssl x509 -in "$cert" -noout -checkend 86400 >/dev/null

compose() {
  local image_file=$1
  shift
  env -i PATH=/usr/sbin:/usr/bin:/sbin:/bin HOME=/root docker compose -p skillcheck-qa-private \
    --env-file "$state/runtime.env" --env-file "$infra/aws/cloudflare.env" --env-file "$image_file" \
    -f "$infra/compose.yaml" -f "$infra/compose.registry.yaml" \
    -f "$infra/aws/compose.aws.yaml" -f "$infra/aws/compose.private-qa.yaml" "$@"
}

ref() {
  local value
  value=$(awk -v key="$2=" 'index($0,key)==1 {print substr($0,length(key)+1)}' "$1")
  [[ $value =~ ^[A-Za-z0-9._/@:-]+$ ]] || return 1
  printf '%s\n' "$value"
}

local_images() {
  local variable image
  for variable in "${variables[@]}"; do
    image=$(ref "$1" "$variable") || return 1
    docker image inspect "$image" >/dev/null || return 1
  done
}

request() {
  curl --silent --show-error --max-time 15 --cacert "$cert" \
    --resolve "$app:443:127.0.0.1" --resolve "$auth:443:127.0.0.1" "$@"
}

smoke() {
  local root="https://$app" code replicas attempt
  request --fail --output /dev/null "$root/" || return 1
  request --fail "$issuer/.well-known/openid-configuration" |
    jq -e --arg issuer "$issuer" '.issuer == $issuer' >/dev/null || return 1
  request --fail "$issuer/protocol/openid-connect/certs" |
    jq -e '.keys | length > 0' >/dev/null || return 1
  request --fail "$root/api/v1/challenges" |
    jq -e 'type == "array" and length > 0' >/dev/null || return 1
  replicas=$(
    for attempt in {1..10}; do
      request --fail "$root/api/v1/instance" | jq -er '.instanceId' || exit 1
    done | sort -u | paste -sd ' '
  ) || return 1
  [[ $replicas == 'core-a core-b' ]] || return 1
  code=$(request --output /dev/null --write-out '%{http_code}' "$root/api/v1/me") || return 1
  [[ $code == 401 ]] || return 1
  code=$(request --output /dev/null --write-out '%{http_code}' "https://$auth/admin/") || return 1
  [[ $code == 404 ]]
}

start() {
  compose "$1" up -d --no-deps --no-build --pull never --wait --wait-timeout 390 "${services[@]}" &&
    smoke
}

restore() {
  local target=$1 checkpoint=$2
  local_images "$target" && compose "$target" config --quiet &&
    start "$target" && cp -- "$target" "$checkpoint" && mv -f -- "$checkpoint" "$current"
}

checkpoint=$(mktemp "$state/qa-release.XXXXXX")
candidate=$(mktemp "$state/qa-images.XXXXXX")
trap 'rm -f -- "$checkpoint" "$candidate"' EXIT

case "${1:-}" in
  apply)
    # The operator confirms backward-compatible schema and a verified recovery point first.
    [[ $# == 6 && $5 =~ ^[a-f0-9]{64}$ && $6 == schema-compatible && ! -e $transaction ]] || exit 2
    cp -- "$2" "$checkpoint"
    [[ $(sha256sum < "$checkpoint" | cut -d ' ' -f1) == "$5" ]] || { echo 'Manifest checksum differs.' >&2; exit 1; }
    python3 "$here/manifest_env.py" "$checkpoint" --platform "$platform" --commit "$3" --namespace "$4" \
      --deployment-config "$config" > "$candidate"
    local_images "$current"
    compose "$candidate" config --quiet
    for variable in "${variables[@]}"; do
      image=$(ref "$candidate" "$variable")
      docker pull --platform "$platform" "$image"
      [[ $(docker image inspect "$image" --format '{{index .Config.Labels "org.opencontainers.image.revision"}}') == "$3" ]]
    done
    image=$(ref "$candidate" WEB_IMAGE)
    [[ $(docker image inspect "$image" --format '{{index .Config.Labels "edu.uce.skillcheck.oidc.issuer"}}') == "$issuer" ]]
    [[ $(docker image inspect "$image" --format '{{index .Config.Labels "edu.uce.skillcheck.oidc.client-id"}}') == "$client" ]]
    cp -- "$current" "$checkpoint"
    mv -f -- "$checkpoint" "$transaction"
    if start "$candidate"; then
      mv -f -- "$candidate" "$current"
      mv -f -- "$transaction" "$previous"
      echo 'Private QA smoke checks passed.'
    elif restore "$transaction" "$checkpoint"; then
      rm -f -- "$transaction"
      echo 'Candidate failed. Restored the previous configured images.' >&2
      exit 1
    else
      echo 'Candidate and rollback checks failed. Preserve volumes and recover before retrying.' >&2
      exit 1
    fi
    ;;
  rollback)
    [[ $# == 2 && $2 == schema-compatible ]] || exit 2
    target=$previous
    [[ ! -s $transaction ]] || target=$transaction
    restore "$target" "$checkpoint"
    rm -f -- "$transaction"
    echo 'Private QA rollback smoke checks passed.'
    ;;
  *)
    echo 'Usage: update_private_qa.sh apply MANIFEST SHA NAMESPACE MANIFEST_SHA256 schema-compatible | rollback schema-compatible' >&2
    exit 2
    ;;
esac
