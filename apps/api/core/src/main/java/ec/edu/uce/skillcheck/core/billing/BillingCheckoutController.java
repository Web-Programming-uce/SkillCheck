package ec.edu.uce.skillcheck.core.billing;

import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authenticated Checkout session creation. The learner identifier comes from the validated JWT
 * subject, never from the request body.
 */
@RestController
@RequestMapping("/api/v1/billing")
public class BillingCheckoutController {

    private final StripeCheckoutClient stripeCheckoutClient;

    public BillingCheckoutController(StripeCheckoutClient stripeCheckoutClient) {
        this.stripeCheckoutClient = stripeCheckoutClient;
    }

    @PostMapping("/checkout-session")
    public CheckoutSessionResponse createCheckoutSession(JwtAuthenticationToken authentication) {
        return stripeCheckoutClient.create(authentication.getToken().getSubject());
    }
}
