# Screen reader acceptance · WP-152

Use the current SkillCheck client and a synthetic learner with a scored attempt, an unscored attempt and enough history for two pages. No rendering lab is needed. Run each flow with one reader active. Start with a fresh session. Record build SHA, test date, locale, OS, device, reader, browser or WebView version and environment. Use headphones, a quiet room and disposable sample speech. Do not retain recordings, credentials or transcripts.

## Controls and platforms

- **NVDA on Windows** — start NVDA, open Speech Viewer, navigate by H and Tab, use Shift+Tab to reverse and Enter or Space to activate. Switch browse/focus mode with NVDA+Space when needed. Repeat in the installed Tauri client with WebView2.
- **Narrator on Windows** — start with Win+Ctrl+Enter, toggle scan mode with Narrator+Space, use headings, Tab and activation keys. Repeat in Tauri. Record the spoken words immediately after each step.
- **TalkBack on physical Android** — enable TalkBack in Accessibility, open the installed app, swipe right or left to traverse and double-tap to activate. Check return focus after system dialogs. Record the Android System WebView version. Emulation cannot pass these rows.

## Tasks and pass criteria

1. **Login.** Locate the sign-in control by name. Trigger an invalid submission and check that the error is reachable and associated with the field. Complete sign-in and confirm focus moves to meaningful authenticated content. On native clients, authentication runs in the system browser outside our control. Assess the handoff, cancellation, return focus and session state separately from the external form. Never capture credential fields.
2. **Consent and recording.** Read the purpose and unchecked consent state. Verify recording is unavailable before consent. Accept, deny microphone access, locate the error and retry with permission. Start recording. Read “Tiempo restante” on demand. Listen through the target for “Tiempo objetivo alcanzado.” once, without continuous interruptions. Stop and reach preview, discard or submit by name. Compare the [panel](../../apps/web/src/features/recording/components/RecordingPanel.tsx) with the [timer](../../packages/ui/src/components/TimerDisplay.tsx). The visible countdown alone cannot prove announcement.
3. **Results.** Open a scored fixture. Confirm the demo disclosure, score label, numeric value out of 100 and rank agree with the visible [results](../../apps/web/src/features/attempts/ResultsPage.tsx). Reach feedback without relying on color. Open REVIEW_REQUIRED and confirm retry is accessible without a fabricated score.
4. **History.** Open history, locate an attempt by its spoken date and status, change page, open details and return. Verify focus stays predictable, entries are distinguishable and empty or failed states provide a way back.

## Browser preflight · 17 December 2026

[Reproduction and observed output](browser-preflight.md) · Chromium desktop and Pixel 7 emulation · mock data · source `886c181`. Focus moved to the invalid email field with an accessible description. Consent gated recording. The target appeared in a status region and the score exposed its numeric value and rank. These checks do not sample spoken output.

**DEV-404-01 · Open · Medium · History, all clients to retest.** Two different attempts for the same challenge, day and status exposed identical link names. The [history link](../../apps/web/src/features/attempts/HistoryPage.tsx) uses only the challenge ID, local date and status. Ask the web owner to include a distinguishing time or an ordinal in the accessible name. Repeat with two attempts in the same minute and compare the spoken names and destinations. Track under WP-152 and WP-150 until corrected.

[SK-408](../sprint-4/evidence/SK-408.md) documents a working Windows DEV journey and a physical Android microphone probe. The Android CI build disables authentication, blocking protected flows until a functional build and approved endpoints are available. Neither result demonstrates TalkBack speech. In provider mode, only assess the external handoff and return under Login. The invalid inline form applies to mock mode.

## Execution record

P = pending a reader session. B = blocked on the authenticated build described in SK-408. Replace each P with Pass, Fail or Blocked and a link to a dated, sanitized note. Include actual speech, focus sequence and expected versus observed behavior. For a failure include an issue or a deviation ID, owner and retest result. A blocked case needs its missing prerequisite.

| ID | Reader | Client | Flow | Result | Evidence or deviation |
| --- | --- | --- | --- | --- | --- |
| NB-1 | NVDA | Windows browser | Login | P | Awaiting device session |
| NB-2 | NVDA | Windows browser | Consent and recording | P | Awaiting device session |
| NB-3 | NVDA | Windows browser | Results | P | Awaiting device session |
| NB-4 | NVDA | Windows browser | History | P | Awaiting device session |
| NT-1 | NVDA | Tauri | Login | P | Awaiting device session |
| NT-2 | NVDA | Tauri | Consent and recording | P | Awaiting device session |
| NT-3 | NVDA | Tauri | Results | P | Awaiting device session |
| NT-4 | NVDA | Tauri | History | P | Awaiting device session |
| WB-1 | Narrator | Windows browser | Login | Partial | [Session WB-1](#wb-1) |
| WB-2 | Narrator | Windows browser | Consent and recording | Inconclusive | [Session WB-2](#wb-2) |
| WB-3 | Narrator | Windows browser | Results | Partial | [Session WB-3](#wb-3) |
| WB-4 | Narrator | Windows browser | History | Fail | [Session WB-4](#wb-4) |
| WT-1 | Narrator | Tauri | Login | P | Awaiting device session |
| WT-2 | Narrator | Tauri | Consent and recording | P | Awaiting device session |
| WT-3 | Narrator | Tauri | Results | P | Awaiting device session |
| WT-4 | Narrator | Tauri | History | P | Awaiting device session |
| TA-1 | TalkBack | Physical Android | Login | B | [SK-408 Android DEV](../sprint-4/evidence/SK-408.md) · WP-146 |
| TA-2 | TalkBack | Physical Android | Consent and recording | B | [SK-408 Android DEV](../sprint-4/evidence/SK-408.md) · WP-146 |
| TA-3 | TalkBack | Physical Android | Results | B | [SK-408 Android DEV](../sprint-4/evidence/SK-408.md) · WP-146 |
| TA-4 | TalkBack | Physical Android | History | B | [SK-408 Android DEV](../sprint-4/evidence/SK-408.md) · WP-146 |

## Evidence note template

```text
Case / date / tester / SHA / environment:
Device / OS / reader / browser or WebView / versions / locale:
Starting fixture and actions:
Expected speech and focus:
Observed speech and focus:
Result / sanitized evidence link:
Deviation or issue / owner / retest:
```

[Automated axe checks](../../tests/e2e/specs/a11y.spec.ts) complement these sessions. Add confirmed defects to the WP-150 test report using the case ID.


## Narrator session · 16 December 2026

Windows 11 build 26200, Narrator 10.0.26100.9949, Spanish speech, Chromium 145.0.7632.6, local Vite web client `41e2894`. Computer-assisted listening with an isolated tab per scenario, mocked API, fake microphone and pre-granted permission. Only short UI phrases are reported. No recording was submitted. Partial means at least one acceptance step remains untested.

### WB-1

From the prefilled email field, Tab announced “Contraseña”, edit mode and masking bullets. The next Tab announced “Iniciar sesión, botón”. Enter returned to the catalog route and speech included “Saltar al contenido”. Email was announced as “Correo electrónico”. Repeat invalid submission and verify authenticated focus with speech. The automated check covers only the field association.

### WB-2

The permission button was initially disabled. Selecting the checkbox announced “Consentimiento de grabación”. Tab and Enter on “Permitir micrófono” produced “Micrófono listo”. Starting capture announced “Detener grabación” and “Grabando”. Stopping reached “Revisión de audio” and “Enviar grabación”.

**DEV-404-02 · Open · recording owner · provisional medium.** Expected one target announcement. After switching back from Results, the final listening window started with about 14 seconds left. There was no per-second chatter. At 00:00 the accessibility tree showed “Tiempo objetivo alcanzado.” but the phrase was absent from the sample ending a few seconds later. Repeat in the foreground for all 75 seconds, keep listening another ten seconds and check denial, retry and manual time reading. Cause unresolved.

**17 December retest · `886c181`.** Same setup. The timing run stayed on the recording route for 75 seconds. Narrator announced “Detener grabación” and “Grabando”. The timer reached 00:00 and exposed the target phrase. Windows focus changed during the final listening sample, so the spoken alert remains inconclusive. Stopping led to “Grabación lista para revisar” with retry and send controls. For a controlled retest keep the browser focused and record only written observations. No real audio upload is necessary.

### WB-3

H twice reached “Resultados” at level one and “Puntaje total” at level two. Down announced the score as 83 percent and a progress indicator, followed by “Rango” and “Gold” on successive presses. The numeric value matched 83/100. Repeat disclosure, feedback and the unscored retry path with speech.

### WB-4

From Estado, Escape then Tab through three links. The first two both announced “Vínculo, intro, uno de diciembre de dos mil veintiséis, evaluado” despite distinct destinations ending 001 and 002. The third announced “requiere revisión”. This confirms DEV-404-01 for Narrator. Retest identification after correction, then pagination, return focus and empty/error states.
