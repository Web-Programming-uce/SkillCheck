package ec.edu.uce.skillcheck.core.weekly;

import java.time.Instant;
import java.util.List;

/**
 * Body of the signed weekly event. It holds only what the summary needs: no email, name, transcript,
 * audio reference or attempt identifier. {@code eventId} is the same for every retry of one week, so
 * the receiver can drop duplicates.
 */
public record WeeklySummaryEvent(String eventId, String type, Instant from, Instant to, List<Learner> users) {

    public static final String TYPE = "weekly.practice-summary";

    /**
     * {@code averageScore} is null when the learner has no scored attempt in the period.
     */
    public record Learner(String userId, boolean consent, int attempts, Integer averageScore) {
    }
}
