package ec.edu.uce.skillcheck.core.error;

/**
 * The Stripe test configuration is missing, so Checkout sessions cannot be created yet.
 */
public class BillingNotConfiguredException extends RuntimeException {

    public BillingNotConfiguredException() {
        super("Billing checkout is not configured.");
    }
}
