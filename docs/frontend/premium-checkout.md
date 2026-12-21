# Premium test Checkout frontend integration

WP-157 adds the authenticated `#/premium` screen and uses the current SkillCheck session. The UI presents Premium in test mode. WP-142 defines the [official billing contract](../contracts/billing-checkout.yaml).

| Operation | Frontend integration |
| --- | --- |
| `POST /api/v1/billing/checkout-session` | The existing bearer session authenticates a request with no body. A successful JSON response contains `checkoutUrl` and a `cs_test_` session identifier. The backend selects the test configuration and associates the session with the signed-in user. |
| `GET /api/v1/me` | The authenticated profile includes `entitlement` with `FREE` or `DEMO_PREMIUM`. A fresh authenticated response with `DEMO_PREMIUM` is the only positive signal used by the screen. |
| Hosted URL | The client accepts the exact HTTPS origin `https://checkout.stripe.com` with `/c/pay/cs_test_<id>`, `/g/pay/cs_test_<id>` or `/pay/cs_test_<id>`. The path identifier must match the returned `sessionId` exactly. A Stripe fragment is preserved. Windows limits the opener capability to these three test-mode paths. |
| Web return | The configured app origin uses `/#/premium` for a regular return and `/#/premium?checkout=cancelled` for a cancellation hint. The client uses an authenticated profile response to determine entitlement. |
| Android and Windows return | The learner returns to SkillCheck after using the external browser. The app can resume verification on focus or visibility recovery. This flow uses the existing authenticated native session. |

Stripe Checkout owns all card entry. The app uses `sessionId` to verify the hosted destination and releases it after the handoff. It retains only the current learner identifier and an absolute deadline in tab-scoped `sessionStorage` to restore verification. Tokens, payment details, session IDs and Checkout URLs are excluded from that storage. Full-page web returns can require sign-in because the web session keeps tokens in memory. The protected route restores the requested screen and checkout verification resumes for the same learner within the original deadline.

Checkout creation allows one request in flight per signed-in learner and uses no automatic mutation retries. An unavailable endpoint leaves the plan unchanged and shows a recovery action. Verification reads `/me` every three seconds while SkillCheck is focused, visible and online, with a two-minute deadline starting when the external browser handoff is prepared. Returning to the app or reconnecting can trigger the next eligible check. Leaving the screen aborts reads and timers while preserving the deadline for a same-user return. Cancellation, sign-out and account replacement discard pending verification. Timeout stops verification, including an in-flight response, and directs the learner to the profile for the current plan.

Test doubles live under the web test tree or use Playwright route interception on an explicit Vite test server. The build guard requires real OIDC in QA and production. The full integration depends on WP-142 creating test sessions and updating the authenticated learner's entitlement in the backend. [Stripe Checkout Sessions API](https://docs.stripe.com/api/checkout/sessions/create) · [Capacitor Browser v8](https://capacitorjs.com/docs/v8/apis/browser) · [Tauri Opener](https://v2.tauri.app/plugin/opener/)
