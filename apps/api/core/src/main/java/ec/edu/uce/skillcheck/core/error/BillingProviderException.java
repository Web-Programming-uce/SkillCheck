package ec.edu.uce.skillcheck.core.error;

/**
 * The external billing provider could not create the requested Checkout session.
 */
public class BillingProviderException extends RuntimeException {

    public BillingProviderException(String message) {
        super(message);
    }

    public BillingProviderException(String message, Throwable cause) {
        super(message, cause);
    }
}
