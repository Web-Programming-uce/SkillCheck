# Sprint 4 test report · WP-150 / WP-217

## Communication lab and integration · 17 December 2026

At `886c181`, [local Surefire cases, Vitest counts and Playwright output](local-2026-12-17.json) record 2 GraphQL, 6 gRPC and 8 SOAP passes with no errors or skips. All 42 browser cases and 419 Vitest cases passed again. Desktop remains outside this local run because Cargo was unavailable. Do not sum repeat runs.

The [communication workflow](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49955275758), [browser tests](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49955275719) and [CI](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49955276136) succeeded at PR #66 head `73915e8`. The counts above come from the local run on the merge.

## Integration check · 16 December 2026

At `41e2894`, [local results and commands](local-2026-12-16.json) show 42 of 42 Playwright cases passing across Chromium and emulated mobile, including Premium and monitoring. Vitest passed 323 web, 62 UI, 31 shared and 3 UI lab tests. The workspace check stopped at missing Cargo. The filtered check excluded desktop. The [rendering lab](../sprint-4/evidence/SK-506.md) ran independently with the API up and down. Keep these samples separate from the PR artifacts below.

## Coverage baseline

15 December 2026 · Source `2361aba` with the WP-149 coverage configuration (`aafe02b`). Windows, Java 21, Node 24, pnpm 12.25.1. The [local extract](local-2026-12-15.json) contains per-suite counts from Surefire and Vitest JUnit XML and the Playwright case list. No hosted result has been attributed to this run.

| Layer and sample cases | Local evidence | GitHub Actions evidence |
| --- | --- | --- |
| Core — attempts, scoring, billing | [159 passed](local-2026-12-15.json) | [159 passed, 0 failed or skipped](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49703325472/artifacts/16956491931) |
| Gateway — routing, WebSocket, rate limiting | [16 passed](local-2026-12-15.json) | [16 passed, 0 failed or skipped](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49703325472/artifacts/16956491931) |
| Web — forms, recording, sessions | [270 passed](local-2026-12-15.json) | [270 passed](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49703325472/artifacts/16955617807) |
| UI — accessible widgets | [62 passed](local-2026-12-15.json) | [62 passed](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49703325472/artifacts/16955617807) |
| Shared — language and ranks | [31 passed](local-2026-12-15.json) | [31 passed](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49703325472/artifacts/16955617807) |
| Playwright — mock login, roles, axe, history, recording and results | [32 listed, 32 passed](local-2026-12-15.json) across desktop and emulated mobile Chromium | [32 passed on PR #56](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49703325557/job/153105755792) · [report](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49703325557/artifacts/16955553043) |
| Android — NativeOAuthRequestTest | [6 passed on JVM](local-2026-12-15.json) | [6 passed with Gradle](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49703325472/artifacts/16955742822) |
| Rust — native_oauth_tests | [7 passed in SK-408](../sprint-4/evidence/SK-408.md#follow-up-quality-checks) at the Windows DEV baseline. Local Cargo unavailable. | [7 Rust library tests passed](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49703325472/artifacts/16956666344) |
| k6 — catalog, search, instance balance, attempts | [All four load jobs passed](#hosted-runs) on `b5615fe`. [Earlier local run](../workflow/LOAD_TEST_REPORT.md) is historical. | [Load](../../.github/workflows/load.yml) · `load-{script}-{sha}` JSON |

The [sanitized evidence extract](actions-2026-12-15.json) preserves Surefire totals, Vitest and Playwright log lines, k6 metrics and archive digests. Local and hosted counts overlap and must not be added. Android and Rust are outside the line threshold. The mock run logged refused proxy requests to localhost port 8081. It does not verify live API behavior.

## Hosted runs

[WP-149 · PR #56](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/pull/56) · [CI](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49703325472) · head `aafe02b`. Verified the archive digests and HTML entry points for [JaCoCo](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49703325472/artifacts/16956491931) and [Vitest V8](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49703325472/artifacts/16955617807). The Gradle XML covers JVM unit tests. The Rust log covers the native library. Device and reader acceptance are separate.

| Module | Covered / executable lines | Coverage | Floor |
| --- | ---: | ---: | ---: |
| core | 1090 / 1468 | 74.25% | 72.25% |
| gateway | 79 / 86 | 91.86% | 89.86% |
| web | 903 / 1273 | 70.93% | 68.92% |
| ui | 161 / 166 | 96.98% | 94.98% |
| shared | 17 / 17 | 100.00% | 98.00% |


[CI for develop 2361aba](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49653674531) succeeded on the base before WP-149. [Surefire artifact](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49653674531/artifacts/16933971247) · [React job](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49653674531/job/152933143254) · [Android package](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49653674531/artifacts/16932557474) · [Tauri build](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/49653674531/job/152933143371). The uploaded Surefire XML and workspace logs match the local counts. The earlier browser run used PR #55 head `9f8ccbe`. The table above now cites PR #56.

[Load run triggered on the QA branch](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/48664818436) · `b5615fe` · 10 December 2026. The workflow exercised a disposable stack on the runner via loopback. These results do not measure deployed QA. All four JSON archives and the Maven ZIP matched the SHA-256 digests published by Actions.

| Route | Job | Summary artifact |
| --- | --- | --- |
| instance-balance | [success](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/48664818436/job/149574972465) | [JSON archive](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/48664818436/artifacts/16465120644) |
| catalog-read | [success](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/48664818436/job/149574973009) | [JSON archive](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/48664818436/artifacts/16464053264) |
| attempts-flow | [success](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/48664818436/job/149574973394) | [JSON archive](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/48664818436/artifacts/16463988378) |
| search | [success](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/48664818436/job/149574973231) | [JSON archive](https://github.com/Web-Programming-uce/Web-Programming-Doc-Work/actions/runs/48664818436/artifacts/16463488736) |

| Scenario | Requests | Checks passed / total | HTTP errors | HTTP p95 (ms) | Scenario-specific check |
| --- | ---: | ---: | ---: | ---: | --- |
| [catalog-read](actions-2026-12-15.json) | 443 | 443/443 | 0% | 14.55 | Below 500 ms |
| [search](actions-2026-12-15.json) | 193 | 192/192 | 0% | 25.65 | Below 800 ms |
| [instance-balance](actions-2026-12-15.json) | 200 | 200/200 | 0% | 36.49 | 100 requests per replica, 50% each against a 30% minimum |
| [attempts-flow](actions-2026-12-15.json) | 13 | 9/9 | 0% | 564.79 | 3 iterations, end-to-end p95 1,015.40 ms against 30,000 ms |

The end-to-end attempt measure spans multiple requests. Its three observations describe this run only. Use the linked job and archive for each scenario to reproduce the figures.

## Reproduce

```sh
pnpm install --frozen-lockfile
(cd apps/api && ./mvnw -B -ntp clean verify)
pnpm -r --no-bail run test:coverage
pnpm --dir tests exec playwright test -c e2e/playwright.config.ts --list
pnpm --filter @skillcheck/tests e2e --workers=2
```

For the isolated Android check, use JDK 21 with JUnit 4.13.2 and Hamcrest Core 1.3 on the classpath. Compile `NativeOAuthRequest.java` and `NativeOAuthRequestTest.java` with `javac -d classes` and run `org.junit.runner.JUnitCore edu.uce.skillcheck.mobile.NativeOAuthRequestTest` with the classes directory included. No Android runtime is involved.

Use the WP-149 revision for coverage. The local browser run used E2E_MOCK_PORT=15173 and a temporary PLAYWRIGHT_BROWSERS_PATH. On the native runners use `testDebugUnitTest` from the Android Gradle wrapper and `cargo test --locked --manifest-path apps/desktop/src-tauri/Cargo.toml`. Follow [the load guide](../../tests/load/README.md) on an authorized test stack.

## Incidents and blockers

Severity reflects impact on this test run. Only close product defects with a correction SHA and regression evidence.

| ID / date | Severity | Symptom | Root cause | Correction commit or disposition | Regression |
| --- | --- | --- | --- | --- | --- |
| ENV-01 · 2026-12-14 | Medium | Playwright launch failed before test execution | Missing chromium-1208 executable in the default cache | Environment workaround, no source change. Installed pinned Chromium in a temporary directory. | [Mock rerun passed](local-2026-12-15.json) |
| ENV-02 · 2026-12-14 | Medium | pnpm check stopped in desktop | Cargo unavailable on PATH | Open. Non-desktop workspace checks passed. | Repeat pnpm check and cargo test on Windows |
| ENV-03 · 2026-12-14 | Low | Vite proxy logged ECONNREFUSED on challenges | No service listening at 127.0.0.1:8081 during mock run | Open. Check mock isolation. | Repeat catalog navigation with proxy logs and compare integration run |
| [SK-408-01](../sprint-4/evidence/SK-408.md#findings-and-handoff) · 2026-12-14 | Medium | Gateway timeout in restricted Windows run | RateLimitDisabledTest exceeded five seconds in sandbox. Exact environment cause unconfirmed. | Environment-specific, no application correction claimed. | Same test passed on host and in the new Maven run. |
| [SK-408-02](../sprint-4/evidence/SK-408.md#native-acceptance-before-and-after) · 2026-12-15 | High | Android authenticated flows blocked | DEV APK has OAuth disabled. Reachable HTTPS configuration pending. | Open under WP-146 and WP-156. | Repeat browser return, consent, upload, result and history on device. |
| [DEV-404-01](local-2026-12-15.json) · SK-404 · 2026-12-15 | Medium | Distinct attempts have identical link names | [HistoryPage](../../apps/web/src/features/attempts/HistoryPage.tsx) formats only challenge, date and state. | Open under WP-152. Request a time or ordinal from the web owner. | [Narrator confirmed duplicate names](local-2026-12-16.json) on 16 December. Retest same-minute attempts with each reader. |
| [DEV-404-02](local-2026-12-16.json) · SK-404 · 2026-12-16 | Medium, provisional | Narrator target phrase absent from sampled audio | Undetermined after tab switch. Status text was visible. | Open under WP-152. | [17 December repeat](local-2026-12-17.json) stayed on the recording route but lost OS focus. Repeat with continuous focus. |
| [LAB-01](local-2026-12-17.json) · 2026-12-17 | Medium, environment | gRPC generation failed on Windows | protoc replaced an accented path character with a question mark and failed to find the proto directory. | Workaround only. No source change. | Rebuild the identical archive in an ASCII path. All 16 passed. Retest the original path after a toolchain fix. |
| [SK-501-E1](https://uce-group-webprogramming.atlassian.net/browse/WP-144) · 2026-12-15 | Evidence blocker | No suite result available in the inspected revision | No SK-501 evidence file in `886c181`. | Open. No security failure inferred. | Collect owner CI run, case, observed behavior and any regression SHA. |

The SK-501 entry tracks missing evidence only. Add confirmed findings separately. For every closed defect include the correction commit and a linked passing regression.
