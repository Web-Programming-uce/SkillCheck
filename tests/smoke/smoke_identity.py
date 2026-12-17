#!/usr/bin/env python3
"""Identity smoke checks for a deployed SkillCheck environment (WP-146). Standard library only.

Checks:
1. ``GET /api/v1/me`` without a token returns 401.
2. Each public client rejects an authorization request without PKCE and with a wrong redirect.
3. USER and ADMIN sign in with Authorization Code and PKCE S256 through the Web client. The callback
   carries the exact state and the RFC 9207 issuer.
4. ``GET /api/v1/me`` returns 200. The administration summary returns 403 for USER, 200 for ADMIN.
5. The refresh token rotates and the previous one is rejected.

Environment: ``QA_APP_URL`` and ``QA_ISSUER`` (HTTPS), ``QA_USER_USERNAME``, ``QA_USER_PASSWORD``,
``QA_ADMIN_USERNAME``, ``QA_ADMIN_PASSWORD``. Credentials, codes and tokens are never printed.
Exit code 0 means every check passed.
"""

from __future__ import annotations

import base64
import hashlib
import html
import http.cookiejar
import json
import os
import re
import secrets
import sys
import urllib.error
import urllib.parse
import urllib.request

WEB_CLIENT = "skillcheck-web"
NATIVE_REDIRECTS = {
    "skillcheck-android": "edu.uce.skillcheck.mobile:/oauth/callback",
    "skillcheck-windows": "http://127.0.0.1:49152/oauth/callback",
}
TIMEOUT = 20


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def call(opener, url: str, data: dict | None = None, headers: dict | None = None):
    body = urllib.parse.urlencode(data).encode() if data is not None else None
    try:
        with opener.open(urllib.request.Request(url, body, headers or {}), timeout=TIMEOUT) as response:
            return response.status, response.headers, response.read().decode()
    except urllib.error.HTTPError as exc:
        with exc:
            return exc.code, exc.headers, exc.read().decode(errors="replace")


def new_opener():
    return urllib.request.build_opener(
        NoRedirect, urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))


class Checks:
    def __init__(self) -> None:
        self.failed = 0

    def check(self, ok: bool, name: str, detail: str) -> None:
        print(f"{'PASS' if ok else 'FAIL'} {name}: {detail}", flush=True)
        self.failed += not ok


def authorize_url(issuer: str, client: str, redirect: str, **extra: str) -> str:
    query = {"client_id": client, "response_type": "code", "scope": "openid",
             "redirect_uri": redirect, **extra}
    return f"{issuer}/protocol/openid-connect/auth?{urllib.parse.urlencode(query)}"


def pkce() -> tuple[str, str]:
    verifier = secrets.token_urlsafe(48)
    digest = hashlib.sha256(verifier.encode()).digest()
    return verifier, base64.urlsafe_b64encode(digest).rstrip(b"=").decode()


def sign_in(checks: Checks, issuer: str, redirect: str, label: str, username: str, password: str) -> dict:
    opener = new_opener()
    verifier, challenge = pkce()
    state = secrets.token_urlsafe(16)
    status, _, page = call(opener, authorize_url(
        issuer, WEB_CLIENT, redirect, state=state, code_challenge=challenge, code_challenge_method="S256"))
    form = re.search(r'<form[^>]*id="kc-form-login"[^>]*>', page)
    action = re.search(r'action="([^"]+)"', form.group(0)) if form else None
    target = html.unescape(action.group(1)) if action else ""
    if status != 200 or not target.startswith(issuer + "/login-actions/"):
        raise RuntimeError(f"{label}: login form unavailable (HTTP {status})")
    status, headers, _ = call(opener, target, {"username": username, "password": password})
    location = headers.get("Location", "")
    if status != 302 or not location.startswith(redirect + "?"):
        raise RuntimeError(f"{label}: login rejected (HTTP {status})")
    params = dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(location).query))
    checks.check(params.get("state") == state and params.get("iss") == issuer, f"{label}-callback",
                 "exact state and RFC 9207 issuer")
    status, _, body = call(opener, issuer + "/protocol/openid-connect/token", {
        "grant_type": "authorization_code", "client_id": WEB_CLIENT, "redirect_uri": redirect,
        "code": params.get("code", ""), "code_verifier": verifier})
    if status != 200:
        raise RuntimeError(f"{label}: token exchange failed (HTTP {status})")
    checks.check(True, f"{label}-login", "Authorization Code with PKCE S256 completed")
    return json.loads(body)


def main() -> int:
    app = os.environ["QA_APP_URL"].rstrip("/")
    issuer = os.environ["QA_ISSUER"]
    if not app.startswith("https://") or not issuer.startswith("https://"):
        raise SystemExit("QA_APP_URL and QA_ISSUER must use HTTPS")
    redirect = app + "/"
    checks = Checks()
    plain = new_opener()

    status, _, _ = call(plain, app + "/api/v1/me")
    checks.check(status == 401, "me-without-token", f"HTTP {status}")

    _, challenge = pkce()
    for client, valid in {WEB_CLIENT: redirect, **NATIVE_REDIRECTS}.items():
        method = {"code_challenge": challenge, "code_challenge_method": "S256"}
        status, _, page = call(new_opener(), authorize_url(issuer, client, valid, **method))
        checks.check(status == 200 and "kc-form-login" in page, f"{client}-login-form", f"HTTP {status}")
        status, headers, page = call(new_opener(), authorize_url(issuer, client, valid))
        rejected = "error=invalid_request" in headers.get("Location", "") and "kc-form-login" not in page
        checks.check(rejected, f"{client}-requires-pkce", f"HTTP {status}, invalid_request={rejected}")
        status, _, page = call(new_opener(), authorize_url(
            issuer, client, "https://unlisted.example/callback", **method))
        checks.check(status == 400, f"{client}-wrong-redirect", f"HTTP {status}")

    for label, expected in (("USER", 403), ("ADMIN", 200)):
        tokens = sign_in(checks, issuer, redirect, label,
                         os.environ[f"QA_{label}_USERNAME"], os.environ[f"QA_{label}_PASSWORD"])
        bearer = {"Authorization": "Bearer " + tokens["access_token"]}
        status, _, _ = call(plain, app + "/api/v1/me", headers=bearer)
        checks.check(status == 200, f"{label}-me", f"HTTP {status}")
        status, _, _ = call(plain, app + "/api/v1/admin/dashboard/summary", headers=bearer)
        checks.check(status == expected, f"{label}-admin-summary", f"HTTP {status}, expected {expected}")
        refresh = {"grant_type": "refresh_token", "client_id": WEB_CLIENT,
                   "refresh_token": tokens["refresh_token"]}
        token_url = issuer + "/protocol/openid-connect/token"
        first, _, _ = call(plain, token_url, refresh)
        second, _, _ = call(plain, token_url, refresh)
        checks.check(first == 200 and second == 400, f"{label}-refresh-rotation",
                     f"first use HTTP {first}, reuse HTTP {second}")

    print("RESULT: PASS" if not checks.failed else f"RESULT: FAIL ({checks.failed})")
    return 1 if checks.failed else 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (RuntimeError, OSError, KeyError) as exc:
        print(f"FAIL: {type(exc).__name__}: {exc}", file=sys.stderr)
        sys.exit(1)
