package ec.edu.uce.skillcheck.core.billing;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.Map;

/**
 * Subset of a Stripe event accepted by {@code POST /api/v1/webhooks/stripe}.
 *
 * <p>Stripe places the learner identifier in {@code data.object.metadata.userId}, with
 * {@code data.object.client_reference_id} as the fallback. Both carry the same authenticated user
 * identifier because the Checkout session is created with both fields.</p>
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record StripeEvent(String id, String type, boolean livemode, Data data) {

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Data(CheckoutSession object) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CheckoutSession(
            String id,
            @JsonProperty("client_reference_id") String clientReferenceId,
            Map<String, String> metadata) {
    }

    /**
     * Adapts the Stripe payload to the billing event consumed by {@link BillingService}.
     */
    BillingEvent toBillingEvent() {
        String userId = null;
        CheckoutSession session = data == null ? null : data.object();
        if (session != null) {
            String metadataUserId = session.metadata() == null ? null : session.metadata().get("userId");
            userId = isBlank(metadataUserId) ? session.clientReferenceId() : metadataUserId;
        }
        BillingEvent.Data payload = isBlank(userId) ? null : new BillingEvent.Data(userId);
        return new BillingEvent(id, type, livemode, payload);
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
