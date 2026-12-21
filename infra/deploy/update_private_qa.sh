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
service_images=(CORE_IMAGE CORE_IMAGE GATEWAY_IMAGE WEB_IMAGE)
variables=(CORE_IMAGE GATEWAY_IMAGE WEB_IMAGE)

fail() { printf '%s\n' "$*" >&2; return 1; }
for tool in docker python3 jq curl openssl flock; do
  command -v "$tool" >/dev/null || { fail "Required host tool is missing: $tool"; exit 1; }
done
exec 9>/run/lock/skillcheck-private-qa.lock
flock 9

jq -e '.environment == "QA"' "$config" >/dev/null
app=$(jq -er '.ingress | split("://")[1]' "$config")
issuer=$(jq -er '.issuer' "$config")
auth=$(jq -er '.issuer | split("/")[2]' "$config")
client=$(jq -er '.client_id' "$config")
platform=$(docker version --format '{{.Server.Os}}/{{.Server.Arch}}')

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

host_preflight() {
  local file version minimum=2.24.4
  version=$(docker compose version --short)
  [[ $version =~ ^v?[0-9]+\.[0-9]+\.[0-9]+ ]] || fail "Cannot determine Docker Compose version."
  version=${BASH_REMATCH[0]#v}
  [[ $(printf '%s\n' "$minimum" "$version" | sort -V | head -1) == "$minimum" ]] ||
    fail "Docker Compose $minimum or later is required for the AWS overlay."
  for file in "$state/runtime.env" "$current" "$state/skillcheck-realm.json" "$cert" \
    "$state/tls/server.key" "$state/tls/trust.p12" "$infra/aws/Caddyfile.private-qa" \
    "$infra/aws/cloudflare.env" "$infra/nginx/load-balancer.conf" "$here/manifest_env.py"; do
    [[ -r $file && -s $file ]] || fail "Required file is missing, empty or unreadable: $file"
  done
  for file in "$state/runtime.env" "$state/tls/server.key"; do
    [[ $(stat -c '%u:%a' -- "$file") == 0:600 ]] || fail "Expected root ownership and mode 0600: $file"
  done
  openssl x509 -in "$cert" -noout -checkend 86400 >/dev/null
  for file in "$app" "$auth"; do
    openssl verify -CAfile "$cert" -purpose sslserver -verify_hostname "$file" "$cert" >/dev/null
  done
  [[ $(openssl x509 -in "$cert" -noout -pubkey) == "$(openssl pkey -in "$state/tls/server.key" -pubout)" ]] ||
    fail "The Caddy certificate and private key differ."
  compose "$current" config --quiet
}

image_id() {
  docker image inspect --format '{{.Id}}' "$1"
}

running_matches() {
  local image_file=$1 index service variable image expected container actual
  for index in "${!services[@]}"; do
    service=${services[index]}
    variable=${service_images[index]}
    image=$(ref "$image_file" "$variable") || return 1
    expected=$(image_id "$image") || return 1
    container=$(compose "$image_file" ps --quiet --status running "$service") || return 1
    [[ $container =~ ^[0-9a-f]{12,64}$ ]] || { fail "Expected one running container for $service."; return 1; }
    actual=$(docker inspect --type container --format '{{.Image}}' "$container") || return 1
    if [[ ! $expected =~ ^sha256:[0-9a-f]{64}$ || $actual != "$expected" ]]; then
      fail "Recovery image mismatch for $service: running $actual, $image resolves to $expected."
      return 1
    fi
    if [[ $service != core-b ]]; then
      printf '%s=%s\n%s_ID=%s\n' "$variable" "$image" "$variable" "$actual"
    fi
  done
}

recovery_matches() {
  local variable image recorded actual
  for variable in "${variables[@]}"; do
    image=$(ref "$1" "$variable") || return 1
    recorded=$(ref "$1" "${variable}_ID") || {
      fail "Recovery checkpoint lacks the recorded image ID for $variable."
      return 1
    }
    actual=$(image_id "$image") || return 1
    if [[ ! $recorded =~ ^sha256:[0-9a-f]{64}$ || $recorded != "$actual" ]]; then
      fail "Recovery image changed for $variable: recorded $recorded, $image resolves to $actual."
      return 1
    fi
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
    running_matches "$1" >/dev/null && smoke
}

restore() {
  local target=$1 checkpoint=$2
  recovery_matches "$target" && compose "$target" config --quiet &&
    start "$target" && recovery_matches "$target" &&
    cp -- "$target" "$checkpoint" && mv -f -- "$checkpoint" "$current"
}

host_preflight
if [[ "$*" == preflight ]]; then
  docker compose version
  python3 --version
  jq --version
  curl --version | sed -n '1p'
  openssl version
  flock --version
  df -h -- "$state" "$(docker info --format '{{.DockerRootDir}}')"
  [[ ! -e $transaction ]] || { fail "A previous update is awaiting recovery."; exit 1; }
  running_matches "$current" >/dev/null
  echo 'Host prerequisites and exact recovery images verified.'
  exit 0
fi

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
    running_matches "$current" > "$checkpoint"
    compose "$candidate" config --quiet
    for variable in "${variables[@]}"; do
      image=$(ref "$candidate" "$variable")
      docker pull --platform "$platform" "$image"
      [[ $(docker image inspect "$image" --format '{{index .Config.Labels "org.opencontainers.image.revision"}}') == "$3" ]]
    done
    image=$(ref "$candidate" WEB_IMAGE)
    [[ $(docker image inspect "$image" --format '{{index .Config.Labels "edu.uce.skillcheck.oidc.issuer"}}') == "$issuer" ]]
    [[ $(docker image inspect "$image" --format '{{index .Config.Labels "edu.uce.skillcheck.oidc.client-id"}}') == "$client" ]]
    recovery_matches "$checkpoint"
    running_matches "$checkpoint" >/dev/null
    mv -f -- "$checkpoint" "$transaction"
    if start "$candidate"; then
      mv -f -- "$candidate" "$current"
      mv -f -- "$transaction" "$previous"
      echo 'Private QA smoke checks passed.'
    elif restore "$transaction" "$checkpoint"; then
      rm -f -- "$transaction"
      echo 'Candidate failed. Restored the previously running image IDs.' >&2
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
    echo 'Usage: update_private_qa.sh preflight | apply MANIFEST SHA NAMESPACE MANIFEST_SHA256 schema-compatible | rollback schema-compatible' >&2
    exit 2
    ;;
esac
