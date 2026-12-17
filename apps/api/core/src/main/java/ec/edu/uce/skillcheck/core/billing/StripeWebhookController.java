package ec.edu.uce.skillcheck.core.billing;

import com.fasterxml.jackson.databind.ObjectMapper;
import ec.edu.uce.skillcheck.core.error.InvalidWebhookException;
import java.io.IOException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Stripe webhook adapter. Stripe signs the raw body with {@code Stripe-Signature: t=<unix>,v1=<hex>}
 * using the endpoint secret; {@link WebhookSignatureVerifier} validates that header with the
 * Stripe secret. The legacy {@code /api/v1/webhooks/billing} route stays available for its tests.
 */
@RestController
@RequestMapping("/api/v1/webhooks")
public class StripeWebhookController {

    private final WebhookSignatureVerifier verifier;
    private final BillingService billingService;
    private final ObjectMapper objectMapper;
    private final String stripeSecret;

    public StripeWebhookController(
            WebhookSignatureVerifier verifier,
            BillingService billingService,
            ObjectMapper objectMapper,
            @Value("${skillcheck.billing.stripe.webhook-secret:}") String stripeSecret) {
        this.verifier = verifier;
        this.billingService = billingService;
        this.objectMapper = objectMapper;
        this.stripeSecret = stripeSecret;
    }

    @PostMapping("/stripe")
    public ResponseEntity<WebhookResult> receive(
            @RequestHeader(value = "Stripe-Signature", required = false) String signature,
            @RequestBody(required = false) byte[] rawBody) {
        verifier.verify(stripeSecret, rawBody, signature);
        if (rawBody == null) {
            throw new InvalidWebhookException("The webhook payload is not valid.");
        }

        StripeEvent event;
        try {
            event = objectMapper.readValue(rawBody, StripeEvent.class);
        } catch (IOException ex) {
            throw new InvalidWebhookException("The webhook payload is not valid.");
        }

        if (event == null) {
            throw new InvalidWebhookException("The webhook payload is not valid.");
        }
        return ResponseEntity.ok(new WebhookResult(billingService.process(event.toBillingEvent())));
    }
}
