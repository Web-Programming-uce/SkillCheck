package ec.edu.uce.skillcheck.core.weekly;

/**
 * The receiver rejected the weekly event, did not answer or did not confirm it.
 */
public class WeeklySummaryDeliveryException extends RuntimeException {

    public WeeklySummaryDeliveryException(String message) {
        super(message);
    }
}
