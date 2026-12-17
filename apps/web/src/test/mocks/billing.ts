import { http, HttpResponse } from "msw/http";

export const testCheckoutUrl = "https://checkout.stripe.com/c/pay/cs_test_skillcheck_fixture#synthetic";

export function mockBilling({
  checkout = () => HttpResponse.json({ checkoutUrl: testCheckoutUrl, sessionId: "cs_test_skillcheck_fixture" }),
  profile = () => HttpResponse.json({ entitlement: "FREE" }),
}: { checkout?: () => Response | Promise<Response>; profile?: () => Response | Promise<Response> } = {}) {
  return [
    http.post("*/api/v1/billing/checkout-session", ({ request }) => {
      if (!request.headers.get("Authorization")?.startsWith("Bearer ")) return new HttpResponse(null, { status: 401 });
      return checkout();
    }),
    http.get("*/api/v1/me", ({ request }) => {
      if (!request.headers.get("Authorization")?.startsWith("Bearer ")) return new HttpResponse(null, { status: 401 });
      return profile();
    }),
  ];
}
