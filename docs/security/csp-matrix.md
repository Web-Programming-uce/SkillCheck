# Content Security Policy matrix (WP-216)

This inventory describes the versioned configuration for the SkillCheck product at `c9a7aeabefc5b6494258e6f40f545f0ef6ecd602`. Deployed headers and policies in installed clients require environment-specific verification.

## Delivery and ownership

| Client | Source and enforcement | Repository ownership reference |
| --- | --- | --- |
| Web / Nginx | [Web Dockerfile](../../apps/web/Dockerfile) installs the [Nginx template](../../infra/nginx/web.conf) and [startup validator](../../infra/nginx/15-skillcheck-config.sh). The validator runs before the image substitutes the two CSP origin variables. Nginx sends an enforcing `Content-Security-Policy` header with `always`, including on errors. | Dennis Bermeo (WP-91, Nginx/Compose/ingress). [Sprint ownership](../../README.md) |
| Android / Capacitor | [Vite](../../apps/web/vite.config.ts) enables the [CSP HTML plugin](../../apps/web/android-content-policy.ts) for `VITE_CLIENT_PLATFORM=android`. The plugin prepends an enforcing CSP `<meta http-equiv>` in build output. [Capacitor](../../apps/mobile/capacitor.config.json) packages `apps/web/dist` and serves it as `https://localhost` in the WebView. | Jordan Sanchez Velarde (WP-89, Android). [Android README](../../apps/mobile/README.md) |
| Windows / Tauri | [Base Tauri configuration](../../apps/desktop/src-tauri/tauri.conf.json) declares `app.security.csp`. The [build wrapper](../../apps/desktop/build-client.mjs) passes a temporary `--config` overlay with the shared build and environment-specific policy. Tauri supplies the WebView2 policy and can add asset hashes/nonces. The packaged Windows origin is `http://tauri.localhost`. | Darwin Toapanta (WP-90, Windows/integration). [Sprint ownership](../../README.md) · [Windows README](../../apps/desktop/README.md) · [Tauri CSP](https://v2.tauri.app/security/csp/) |

Frontend, Platform and Security reviewers should review changes affecting shared assets, ingress and CSP. The names above reflect documented project ownership. [Git workflow](../workflow/GIT_WORKFLOW.md) · [Master Specification](../requirements/SkillCheck_Master_Specification.md)

## Configured directives

The table shows explicit directives in source. A dash means the directive is omitted. For omitted fetch directives, the applicable CSP fallback governs. [CSP directive reference](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy)

| Directive | Web / Nginx | Android / Capacitor | Windows / Tauri |
| --- | --- | --- | --- |
| `default-src` | `'self'` | `'self'` | `'self'` |
| `script-src` | `'self' 'wasm-unsafe-eval'` | `'self' 'wasm-unsafe-eval'` | `'self' 'wasm-unsafe-eval'` |
| `style-src` | `'self' 'unsafe-inline'` | `'self' 'unsafe-inline'` | `'self' 'unsafe-inline'` |
| `img-src` | `'self' data:` | `'self' data:` | `'self' asset: http://asset.localhost data:` |
| `font-src` | `'self'` | `'self'` | `'self'` |
| `media-src` | `'self' blob:` | `'self' blob: mediastream:` | `'self' blob: mediastream:` |
| `connect-src` | `'self' ${SKILLCHECK_CSP_OIDC_ORIGIN} ${SKILLCHECK_CSP_WS_ORIGINS} ${SKILLCHECK_CSP_SENTRY_ORIGIN}` | `'self'`, configured API and corresponding WebSocket origins if set, plus the OIDC origin in `oidc` mode and the configured Sentry ingest origin | `'self' ipc: http://ipc.localhost http://127.0.0.1:8081 ws://127.0.0.1:8081` in base config. The wrapper replaces the two loopback gateway origins and adds the OIDC origin in `oidc` mode and the configured Sentry ingest origin. |
| `object-src` | `'none'` | `'none'` | `'none'` |
| `base-uri` | `'self'` | `'self'` | `'self'` |
| `frame-ancestors` | `'none'` | — (unsupported in meta-delivered CSP) | `'none'` |
| `form-action` | — | `'self'` | — |

There are no explicit `frame-src`, `worker-src`, `report-to` or `report-uri` directives in these policies. Poppins and the theme startup script are bundled locally. Nginx separately sends `Permissions-Policy: microphone=(self)` and `X-Frame-Options: DENY`. Android OS/WebView microphone grants and Tauri capabilities and Windows microphone grants are separate controls. The Windows native OAuth loopback reply has its own header, `default-src 'none'; frame-ancestors 'none'; base-uri 'none'`. [Android manifest](../../apps/mobile/android/app/src/main/AndroidManifest.xml) · [Tauri capabilities](../../apps/desktop/src-tauri/capabilities/default.json) · [Loopback handler](../../apps/desktop/src-tauri/src/native_oauth.rs)

WP-185 opens Stripe-hosted test Checkout through top-level web navigation, Capacitor Browser on Android, or the default system browser via Tauri Opener on Windows. The frontend validates the exact HTTPS origin and a hosted test-session path before opening it. The Windows capability gives only the local main window `opener:allow-open-url` for `https://checkout.stripe.com/c/pay/cs_test_*` and `https://checkout.stripe.com/pay/cs_test_*`, using the default browser. Automatic link interception, Opener default permissions, arbitrary URL and file access, and shell access are outside that capability. The flow adds no CSP fetch, frame, script or style sources. [Checkout URL validation](../../apps/web/src/features/premium/externalBrowser.ts) · [Windows capability](../../apps/desktop/src-tauri/capabilities/default.json) · [Tauri Opener scopes](https://v2.tauri.app/plugin/opener/)

WP-158 adds one exact optional HTTPS ingest origin to `connect-src`. Android and Windows derive it from the same validated public DSN and full build SHA used by the browser SDK. The web image bakes the derived origin and the Nginx validator requires runtime `SKILLCHECK_CSP_SENTRY_ORIGIN` to match before substituting the template. Unconfigured builds add no source. This applies to JavaScript errors in native WebViews and the browser. JVM monitoring is a separate backend integration. Native Java and Rust crashes are outside the WebView SDK coverage. [Monitoring evidence](../sprint-4/evidence/SK-503.md)

## Environment behavior

| Environment | Web / Nginx | Android / Capacitor | Windows / Tauri |
| --- | --- | --- | --- |
| DEV / local test | Direct Vite development and Playwright mock mode do not use the Nginx header. Local Compose sets WebSocket origins for `127.0.0.1` and `localhost` on the web port. The optional identity overlay sets the loopback HTTP issuer origin. The validator allows empty DEV/test values and checks nonempty values against the loopback patterns. | The Android build emits the same directive set. A configured DEV API uses HTTPS or an explicitly permitted local HTTP URL at build validation. Gradle/WebView permits the `http://10.0.2.2` emulator route only with `-PskillcheckEmulatorHttp=true` in a DEV debug variant. Android OIDC requires an HTTPS issuer, including in DEV. | Wrapper defaults to `http://127.0.0.1:8081` and `ws://127.0.0.1:8081`, allows DEV loopback HTTP, and permits a DEV loopback HTTP OIDC issuer. No `devCsp` is defined. Tauri uses `csp` for dev as well. [Tauri configuration](https://v2.tauri.app/reference/config/#csp) |
| QA / production | Registry Compose supplies an exact HTTPS issuer origin and one exact `wss://` public ingress origin. Startup rejects mismatched image/target environments or issuer values, and requires the CSP issuer origin to match the issuer URL. The web build requires OIDC and the container serves the API from the same origin. | Vite requires an explicit HTTPS API origin and OIDC with an HTTPS realm issuer. The CSP adds their exact origins and the derived WSS origin. The emulator cleartext opt-in is rejected. | Wrapper requires an explicit HTTPS API origin and derives WSS. Vite requires OIDC with an HTTPS realm issuer. The merged policy keeps the Tauri IPC entries and adds only the selected environment's API, WSS and OIDC origins. |

[Local Compose](../../infra/compose.yaml) · [Identity overlay](../../infra/compose.identity.yaml) · [Registry Compose](../../infra/compose.registry.yaml) · [Frontend build validation](../../apps/web/build-environment.ts) · [Android Gradle configuration](../../apps/mobile/android/app/build.gradle)

## Constraints for future integrations

| Integration | Review before enablement |
| --- | --- |
| Stripe test Checkout | A redirect to Stripe-hosted Checkout can use the backend to create the session and avoids loading Stripe.js or frames in the app. An embedded flow would require reviewing the selected Stripe product's exact `script-src`, `frame-src`, `connect-src` and any necessary image origins on each client. Android `form-action 'self'` also affects cross-origin form submissions. Preserve the test-mode boundary and verify redirect/return behavior on the native clients. [Stripe Checkout](https://docs.stripe.com/payments/checkout/how-checkout-works) · [Stripe security guide](https://docs.stripe.com/security/guide) |
| Sentry | For a browser SDK that sends events directly, review the exact HTTPS ingest origin in `connect-src` for each environment. Session Replay can add worker requirements and needs separate privacy approval. Review whether a bundled same-origin worker meets the feature's needs before considering blob-backed workers. [Sentry CSP guidance](https://www.sentry.help/en/articles/13965155-how-do-i-configure-my-content-security-policy-csp-to-allow-sentry) · [Replay configuration](https://docs.sentry.io/platforms/javascript/session-replay/configuration/) |
| WebAssembly | WP-160 enables same-origin audio analysis through `'wasm-unsafe-eval'` in `script-src`. Nginx serves the packaged asset as `application/wasm`. WebViews can instantiate buffered bytes if streaming is unavailable. The app falls back to local JavaScript when loading or compiling the asset fails. Keep general JavaScript `'unsafe-eval'` out of the policy. [MDN `script-src`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src) |

For future policy changes, capture the response header or packaged policy and check console violations in the actual browser or WebView. Exercise same-origin assets, themes, recording playback, API calls, WebSocket upgrades, OIDC and any added integration. A Vite browser run alone cannot verify the Nginx header or packaged WebView enforcement.
