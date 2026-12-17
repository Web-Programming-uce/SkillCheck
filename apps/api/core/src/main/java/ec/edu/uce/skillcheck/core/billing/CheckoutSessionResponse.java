package ec.edu.uce.skillcheck.core.billing;

/**
 * Response of {@code POST /api/v1/billing/checkout-session}.
 *
 * @param checkoutUrl HTTPS URL of the hosted test-mode Stripe Checkout session
 * @param sessionId identifier of the created Stripe Checkout session ({@code cs_test_...})
 */
public record CheckoutSessionResponse(String checkoutUrl, String sessionId) {
}
