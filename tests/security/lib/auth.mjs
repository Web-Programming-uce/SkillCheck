// Same technique as tests/load/lib/dev-login.js: Authorization Code with PKCE against the
// local DEV realm. Errors never include credentials, codes or tokens.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { KEYCLOAK_URL, request } from "./http.mjs";

export const ISSUER = `${KEYCLOAK_URL}/realms/skillcheck`;
const OIDC = `${ISSUER}/protocol/openid-connect`;

function credentials(role) {
  const username = process.env[`SECURITY_${role}_USER`];
  const password = process.env[`SECURITY_${role}_PASSWORD`];
  if (!username || !password) {
    throw new Error(`Set SECURITY_${role}_USER and SECURITY_${role}_PASSWORD (synthetic DEV user).`);
  }
  return { username, password };
}

/** Logs in the synthetic LEARNER (role USER, plan FREE) or ADMIN and returns an access token. */
export async function login(role, {
  clientId = "skillcheck-web",
  redirectUri = "http://127.0.0.1:8080/security-test-callback",
} = {}) {
  const { username, password } = credentials(role);
  const verifier = randomBytes(32).toString("base64url");
  const state = randomUUID();
  const form = await request(`${OIDC}/auth?${new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    scope: "openid",
    redirect_uri: redirectUri,
    state,
    code_challenge_method: "S256",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
  })}`);
  const html = await form.text();
  const action = html.match(/<form[^>]*id="kc-form-login"[^>]*action="([^"]+)"/)?.[1]?.replaceAll("&amp;", "&");
  if (form.status !== 200 || !action?.startsWith(`${ISSUER}/login-actions/`)) {
    throw new Error(`Keycloak login form unavailable for ${clientId} (HTTP ${form.status}).`);
  }

  const cookie = form.headers.getSetCookie().map((value) => value.split(";", 1)[0]).join("; ");
  const submitted = await request(action, {
    method: "POST",
    headers: { Cookie: cookie },
    body: new URLSearchParams({ username, password }),
  });
  await submitted.body?.cancel();
  const location = submitted.headers.get("location") ?? "";
  if (submitted.status !== 302 || !location.startsWith(`${redirectUri}?`)) {
    throw new Error(`DEV login failed for ${role} (HTTP ${submitted.status}).`);
  }
  const callback = new URL(location).searchParams;
  if (callback.get("state") !== state || !callback.get("code")) throw new Error("Invalid authorization callback.");

  const exchange = await request(`${OIDC}/token`, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: clientId,
      redirect_uri: redirectUri,
      code_verifier: verifier,
      code: callback.get("code"),
    }),
  });
  const token = exchange.ok ? (await exchange.json()).access_token : undefined;
  if (!token) throw new Error(`DEV token exchange failed (HTTP ${exchange.status}).`);
  return token;
}

/** Reads claims without verifying the signature. The API under test does the verification. */
export const claims = (token) => JSON.parse(Buffer.from(token.split(".")[1], "base64url"));
