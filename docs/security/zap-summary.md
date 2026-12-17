# ZAP passive baseline (WP-202)

**Result: no high findings.** Every alert is classified below. The two medium CSP alerts are handed over to their owner.

- Date and environment: 17 December 2026, local DEV stack started with `node scripts/demo.mjs start`.
- Application code: same as develop `886c181`; branch `chore/WP-145-zap-baseline-security-gate`.
- Tool: ZAP 2.17.1 (`ghcr.io/zaproxy/zaproxy:2.17.1`), `zap-baseline.py`. Traditional spider and passive rules only; no active scan.
- Reports: [web](zap-report.html) and [gateway](zap-report-gateway.html).

`host.docker.internal` in the reports is the local host seen from the ZAP container.

| Target | URLs | High | Medium | Low | Informational | Rules passed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Web, `http://127.0.0.1:8080` | 8 | 0 | 2 | 3 | 3 | 63 |
| Gateway, `http://127.0.0.1:8081/api/v1/challenges` | 7 | 0 | 0 | 1 | 2 | 66 |

Risk columns count alert types, not occurrences.

## Web alerts

| Alert (rule) | Risk | Count | URL | Classification |
| --- | --- | ---: | --- | --- |
| CSP: Failure to Define Directive with No Fallback (10055) | Medium | 3 | `/`, `/robots.txt`, `/sitemap.xml` | Handed over to Darwin Toapanta (CSP owner per Sprint 4). `form-action` is missing in the web policy; the Android policy already sets `'self'`. |
| CSP: style-src unsafe-inline (10055) | Medium | 3 | `/`, `/robots.txt`, `/sitemap.xml` | Handed over to Darwin Toapanta (CSP owner per Sprint 4). Remove it or record the reason in the [CSP matrix](csp-matrix.md). |
| Cross-Origin-Opener-Policy Header Missing or Invalid (90004) | Low | 3 | `/`, `/robots.txt`, `/sitemap.xml` | Accepted (low), owner Jostin Lemache, follow-up next sprint. The login and Checkout flows must be tested first. |
| Cross-Origin-Resource-Policy Header Missing or Invalid (90004) | Low | 5 | `/`, `/theme-init.js`, `/assets/index-iPpLOBvi.css`, `/robots.txt`, `/sitemap.xml` | Accepted (low), owner Jostin Lemache, follow-up next sprint. These are public static files without user data. |
| Cross-Origin-Embedder-Policy Header Missing or Invalid (90004) | Low | 3 | `/`, `/robots.txt`, `/sitemap.xml` | Accepted (low), owner Jostin Lemache, follow-up next sprint. It can block cross-origin resources. A search of `apps/web/src` found no `SharedArrayBuffer`, a feature that needs cross-origin isolation. |
| Information Disclosure - Suspicious Comments (10027) | Informational | 1 | `/assets/index-CNGlm5FZ.js` | False positive: the word "user" matched text inside minified library code. |
| Modern Web Application (10109) | Informational | 3 | `/`, `/robots.txt`, `/sitemap.xml` | Accepted: describes a single-page application; not a weakness. |
| Storable and Cacheable Content (10049) | Informational | 5 | `/`, `/theme-init.js`, `/assets/index-iPpLOBvi.css`, `/robots.txt`, `/sitemap.xml` | Accepted: public static files without user data. |

The three Cross-Origin headers belong in `infra/nginx/web.conf` (CODEOWNERS `/infra/`, WP-105). They are not added now because their effect on login and on the Capacitor and Tauri clients has not been tested.

## Gateway alerts

| Alert (rule) | Risk | Count | URL | Classification |
| --- | --- | ---: | --- | --- |
| Cross-Origin-Resource-Policy Header Missing or Invalid (90004) | Low | 1 | `/api/v1/challenges` | Accepted: public catalog data, served as JSON with `nosniff`. |
| Non-Storable Content (10049) | Informational | 1 | `/api/v1/challenges` | Accepted: `no-store` is the intended behavior. |
| Storable and Cacheable Content (10049) | Informational | 4 | `/`, `/api/v1`, `/robots.txt`, `/sitemap.xml` | Accepted: 404 and redirect responses without user data. |

## How to run

```bash
node --test tests/security/zap-baseline.test.mjs
node tests/security/zap-baseline.mjs http://127.0.0.1:8080 zap-report
node tests/security/zap-baseline.mjs http://127.0.0.1:8081/api/v1/challenges zap-report-gateway
```

The script checks the host against `ALLOWED_TARGETS` (default `127.0.0.1,localhost`) before it calls Docker. Set that variable by hand only for an authorized QA run. Reports go to the untracked `security-results/zap/` folder. The script fails if there is a high finding or if ZAP does not complete.

## Limitations

- The scan was not authenticated, so private pages and endpoints were not covered.
- The traditional spider does not run JavaScript. It found the entry page and some static files, not the internal routes of the web application.
- `/robots.txt` and `/sitemap.xml` do not exist on the web target; Nginx returns the application page, which repeats the alerts.
- The gateway root returns 404, so its scan started at the public catalog.
- QA and production were not scanned.
