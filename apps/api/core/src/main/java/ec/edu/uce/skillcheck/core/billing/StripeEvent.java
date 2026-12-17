package ec.edu.uce.skillcheck.core.billing;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.JsonNode;
import ec.edu.uce.skillcheck.core.error.InvalidWebhookException;
import java.util.Map;

/**
 * Subset of a Stripe event accepted by {@code POST /api/v1/webhooks/stripe}.
 *
 * <p>Stripe places the learner identifier in {@code data.object.metadata.userId}, with
 * {@code data.object.client_reference_id} as the fallback. Both carry the same authenticated user
 * identifier because the Checkout session is created with both fields.</p>
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record StripeEvent(String id, String type, JsonNode livemode, Data data) {

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Data(CheckoutSession object) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CheckoutSession(
            String id,
            String mode,
            String status,
            @JsonProperty("payment_status") String paymentStatus,
            @JsonProperty("client_reference_id") String clientReferenceId,
            Map<String, String> metadata) {
    }

    /**
     * Adapts the Stripe payload to the billing event consumed by {@link BillingService}.
     */
    BillingEvent toBillingEvent() {
        if (!StripeCheckoutClient.isExplicitTestMode(livemode)) {
            throw new InvalidWebhookException("Only explicit Stripe test-mode events are accepted.");
        }
        if (!BillingService.CHECKOUT_COMPLETED.equals(type)) {
            return new BillingEvent(id, type, false, null);
        }

        CheckoutSession session = data == null ? null : data.object();
        if (session == null || !StripeCheckoutClient.isTestSessionId(session.id())
                || !"payment".equals(session.mode()) || !"complete".equals(session.status())
                || !"paid".equals(session.paymentStatus())) {
            throw invalidCheckout();
        }

        String metadataUserId = session.metadata() == null ? null : session.metadata().get("userId");
        String reference = session.clientReferenceId();
        String userId = isBlank(metadataUserId) ? reference : metadataUserId;
        if (isBlank(userId) || (!isBlank(reference) && !reference.equals(userId))) {
            throw invalidCheckout();
        }
        return new BillingEvent(id, type, false, new BillingEvent.Data(userId));
    }

    private static InvalidWebhookException invalidCheckout() {
        return new InvalidWebhookException("The Stripe Checkout session is not valid for fulfillment.");
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
