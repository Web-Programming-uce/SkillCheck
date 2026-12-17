#!/usr/bin/env bash
# Provision the skillcheck QA realm with the Keycloak admin CLI. Run as root on the QA host,
# with keycloak-db running and Keycloak stopped (first run) or already provisioned.
#   provision-realm.sh bootstrap   create the permanent administrator and the realm
#   provision-realm.sh export      print the realm configuration without users or secrets
# Passwords travel through stdin or environment variables, never through arguments or output.
set -euo pipefail

cd "$(dirname "$0")/../../.."
env_file=${QA_ENV_FILE:-/opt/skillcheck/.env.qa}
# shellcheck disable=SC1090
set -a; . "$env_file"; set +a

compose() {
  docker compose -p skillcheck-qa --env-file "$env_file" \
    -f infra/compose.yaml -f infra/keycloak/qa/compose.qa.yaml "$@"
}
kcadm() { compose exec -T keycloak /opt/keycloak/bin/kcadm.sh "$@" --config /tmp/kcadm.config; }
login() {
  local attempt output
  # Keycloak can report healthy a moment before bootstrapping ends and answer 503 until then.
  for attempt in 1 2 3 4 5 6; do
    if output=$(KC_CLI_PASSWORD=$2 compose exec -T -e KC_CLI_PASSWORD keycloak \
      /opt/keycloak/bin/kcadm.sh config credentials --config /tmp/kcadm.config \
      --server http://localhost:8080 --realm master --user "$1" 2>&1 </dev/null); then
      return 0
    fi
    sleep 5
  done
  echo "administrator login failed: $output" >&2
  exit 1
}
logout() { compose exec -T keycloak rm -f /tmp/kcadm.config || true; }

# JSON for one account. Realm roles come from the default role, plus ADMIN when requested.
user_json() {
  jq -n --arg name "$1" --arg first "$2" '{
    username: $name, email: $name, emailVerified: true, enabled: true,
    firstName: $first, lastName: "QA", requiredActions: [],
    credentials: [{type: "password", value: env.NEW_PASSWORD, temporary: false}]}'
}

realm_json() {
  jq -n --arg app "https://$QA_APP_HOST" '
    def mappers: [
      {name: "skillcheck-api-audience", protocol: "openid-connect",
       protocolMapper: "oidc-audience-mapper", consentRequired: false,
       config: {"included.custom.audience": "skillcheck-api", "access.token.claim": "true",
                "id.token.claim": "false", "introspection.token.claim": "true"}},
      {name: "realm-roles", protocol: "openid-connect",
       protocolMapper: "oidc-usermodel-realm-role-mapper", consentRequired: false,
       config: {"claim.name": "realm_access.roles", "jsonType.label": "String",
                "multivalued": "true", "access.token.claim": "true", "id.token.claim": "false",
                "userinfo.token.claim": "false", "introspection.token.claim": "true"}}];
    def client($id; $name; $redirect; $origin; $extra): {
      clientId: $id, name: $name, protocol: "openid-connect", enabled: true,
      publicClient: true, standardFlowEnabled: true, implicitFlowEnabled: false,
      directAccessGrantsEnabled: false, serviceAccountsEnabled: false, frontchannelLogout: false,
      redirectUris: [$redirect], webOrigins: [$origin],
      attributes: ({"pkce.code.challenge.method": "S256",
                    "exclude.issuer.from.auth.response": "false",
                    "access.token.signed.response.alg": "RS256",
                    "id.token.signed.response.alg": "RS256"} + $extra),
      protocolMappers: mappers};
    {realm: "skillcheck", displayName: "SkillCheck QA", enabled: true,
     sslRequired: "all", registrationAllowed: false, loginWithEmailAllowed: true,
     resetPasswordAllowed: false, bruteForceProtected: true, passwordPolicy: "length(12)",
     defaultSignatureAlgorithm: "RS256", accessTokenLifespan: 300, ssoSessionIdleTimeout: 1800,
     revokeRefreshToken: true, refreshTokenMaxReuse: 0,
     roles: {realm: [
       {name: "USER", description: "SkillCheck learner. Granted to every new user."},
       {name: "ADMIN", description: "SkillCheck administrator. Assigned explicitly."},
       {name: "offline_access", description: "${role_offline-access}"},
       {name: "uma_authorization", description: "${role_uma_authorization}"},
       {name: "default-roles-skillcheck", description: "${role_default-roles}", composite: true,
        composites: {realm: ["USER", "offline_access", "uma_authorization"]}}]},
     defaultRole: {name: "default-roles-skillcheck"},
     clients: [
       client("skillcheck-web"; "SkillCheck Web QA"; $app + "/"; $app;
              {"post.logout.redirect.uris": ($app + "/")}),
       client("skillcheck-android"; "SkillCheck Android QA";
              "edu.uce.skillcheck.mobile:/oauth/callback"; "https://localhost"; {}),
       client("skillcheck-windows"; "SkillCheck Windows QA";
              "http://127.0.0.1/oauth/callback"; "http://tauri.localhost"; {})]}'
}

case "${1:-}" in
  bootstrap)
    # A random temporary administrator exists only during this run.
    temporary="bootstrap-$(openssl rand -hex 4)"
    BOOTSTRAP_PASSWORD=$(openssl rand -hex 24)
    export BOOTSTRAP_PASSWORD
    compose stop keycloak
    compose up -d --wait keycloak-db
    compose run --rm -T --no-deps -e BOOTSTRAP_PASSWORD keycloak \
      bootstrap-admin user --username "$temporary" --password:env BOOTSTRAP_PASSWORD
    compose up -d --wait --wait-timeout 300 keycloak
    trap logout EXIT

    login "$temporary" "$BOOTSTRAP_PASSWORD"
    NEW_PASSWORD=$KC_ADMIN_PASSWORD jq -n '{username: env.KC_ADMIN_USERNAME, enabled: true,
      credentials: [{type: "password", value: env.NEW_PASSWORD, temporary: false}]}' |
      kcadm create users -r master -f -
    kcadm add-roles -r master --uusername "$KC_ADMIN_USERNAME" --rolename admin

    login "$KC_ADMIN_USERNAME" "$KC_ADMIN_PASSWORD"
    id=$(kcadm get users -r master -q "username=$temporary" -q exact=true | jq -er '.[0].id')
    kcadm delete "users/$id" -r master
    echo "temporary administrator removed"

    realm_json | kcadm create realms -f -
    NEW_PASSWORD=$QA_USER_PASSWORD user_json "$QA_USER_USERNAME" User |
      kcadm create users -r skillcheck -f -
    NEW_PASSWORD=$QA_ADMIN_PASSWORD user_json "$QA_ADMIN_USERNAME" Admin |
      kcadm create users -r skillcheck -f -
    kcadm add-roles -r skillcheck --uusername "$QA_ADMIN_USERNAME" --rolename ADMIN
    echo "realm skillcheck provisioned"
    ;;
  export)
    trap logout EXIT
    login "$KC_ADMIN_USERNAME" "$KC_ADMIN_PASSWORD"
    kcadm create realms/skillcheck/partial-export -q exportClients=true \
      -q exportGroupsAndRoles=true -o |
      jq 'def clean: walk(if type == "object" then del(.id, .containerId, .secret) else . end);
        {realm, displayName, enabled, sslRequired, registrationAllowed, loginWithEmailAllowed,
         resetPasswordAllowed, bruteForceProtected, passwordPolicy, defaultSignatureAlgorithm,
         accessTokenLifespan, ssoSessionIdleTimeout, revokeRefreshToken, refreshTokenMaxReuse,
         defaultRole, roles: {realm: .roles.realm},
         clients: [.clients[] | select(.clientId | startswith("skillcheck-"))]} | clean'
    ;;
  *)
    echo "usage: $0 bootstrap|export" >&2
    exit 2
    ;;
esac
