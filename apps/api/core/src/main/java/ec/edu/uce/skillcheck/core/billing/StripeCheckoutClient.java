package ec.edu.uce.skillcheck.core.billing;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.databind.JsonNode;
import ec.edu.uce.skillcheck.core.error.BillingNotConfiguredException;
import ec.edu.uce.skillcheck.core.error.BillingProviderException;
import java.net.URI;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Creates Stripe Checkout sessions in test mode through the Checkout Sessions REST API.
 *
 * <p>The Stripe Java SDK is intentionally not used: a single form-encoded POST is enough. The
 * authenticated user identifier is sent both as {@code client_reference_id} and as
 * {@code metadata[userId]}, so the webhook can resolve it from either place. Return URLs come
 * from configuration, never from the request, and must use HTTPS. No live key is ever read from
 * the repository; an empty secret key disables the endpoint with {@code 503}.</p>
 */
@Component
public class StripeCheckoutClient {

    static final String CHECKOUT_HOST = "checkout.stripe.com";
    private static final Pattern TEST_SESSION_ID = Pattern.compile("cs_test_[A-Za-z0-9_]+");

    private final RestClient restClient;
    private final String secretKey;
    private final String successUrl;
    private final String cancelUrl;
    private final long amountCents;
    private final String currency;

    public StripeCheckoutClient(
            RestClient.Builder restClientBuilder,
            @Value("${skillcheck.billing.stripe.secret-key:}") String secretKey,
            @Value("${skillcheck.billing.stripe.api-base:https://api.stripe.com}") String apiBase,
            @Value("${skillcheck.billing.stripe.success-url:}") String successUrl,
            @Value("${skillcheck.billing.stripe.cancel-url:}") String cancelUrl,
            @Value("${skillcheck.billing.stripe.amount-cents:990}") long amountCents,
            @Value("${skillcheck.billing.stripe.currency:usd}") String currency) {
        this.restClient = restClientBuilder.baseUrl(apiBase).build();
        this.secretKey = secretKey;
        this.successUrl = successUrl;
        this.cancelUrl = cancelUrl;
        this.amountCents = amountCents;
        this.currency = currency;
    }

    public CheckoutSessionResponse create(String userId) {
        if (secretKey == null || !secretKey.startsWith("sk_test_") || secretKey.length() == "sk_test_".length()) {
            throw new BillingNotConfiguredException();
        }
        if (isBlank(userId)) {
            throw new IllegalArgumentException("A user identifier is required.");
        }
        requireHttps(successUrl);
        requireHttps(cancelUrl);

        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("mode", "payment");
        form.add("success_url", successUrl);
        form.add("cancel_url", cancelUrl);
        form.add("client_reference_id", userId);
        form.add("metadata[userId]", userId);
        form.add("line_items[0][quantity]", "1");
        form.add("line_items[0][price_data][currency]", currency);
        form.add("line_items[0][price_data][unit_amount]", Long.toString(amountCents));
        form.add("line_items[0][price_data][product_data][name]", "SkillCheck Premium (test)");

        StripeSession session;
        try {
            session = restClient.post()
                    .uri("/v1/checkout/sessions")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + secretKey)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .body(StripeSession.class);
        } catch (RestClientException ex) {
            throw new BillingProviderException("Stripe Checkout session creation failed.", ex);
        }

        if (session == null || !isTestSessionId(session.id()) || !isExplicitTestMode(session.livemode())
                || !isAllowedCheckoutUrl(session.url(), session.id())) {
            throw new BillingProviderException("Stripe returned an unexpected Checkout session.");
        }
        return new CheckoutSessionResponse(session.url(), session.id());
    }

    static boolean isTestSessionId(String id) {
        return id != null && TEST_SESSION_ID.matcher(id).matches();
    }

    static boolean isExplicitTestMode(JsonNode livemode) {
        return livemode != null && livemode.isBoolean() && !livemode.booleanValue();
    }

    private static boolean isAllowedCheckoutUrl(String value, String sessionId) {
        if (isBlank(value)) {
            return false;
        }
        try {
            URI uri = URI.create(value);
            String path = uri.getRawPath();
            return "https".equalsIgnoreCase(uri.getScheme())
                    && CHECKOUT_HOST.equalsIgnoreCase(uri.getHost())
                    && uri.getPort() == -1
                    && uri.getUserInfo() == null
                    && (("/c/pay/" + sessionId).equals(path)
                            || ("/g/pay/" + sessionId).equals(path)
                            || ("/pay/" + sessionId).equals(path));
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private static void requireHttps(String value) {
        if (isBlank(value)) {
            throw new BillingNotConfiguredException();
        }
        try {
            URI uri = URI.create(value);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || isBlank(uri.getHost()) || uri.getUserInfo() != null) {
                throw new BillingNotConfiguredException();
            }
        } catch (IllegalArgumentException ex) {
            throw new BillingNotConfiguredException();
        }
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record StripeSession(String id, String url, JsonNode livemode) {
    }
}
