package ec.edu.uce.skillcheck.core.weekly;

import java.time.Instant;
import java.util.List;

public interface WeeklySummaryRepository {

    /**
     * Learners who opted in, with their activity in {@code [from, to)}. Nobody else is read.
     */
    List<WeeklySummaryEvent.Learner> findOptedIn(Instant from, Instant to);

    /**
     * Marks the event as delivered inside the current transaction. A second replica waits for that
     * transaction and gets {@code false} if it commits, or takes over if it rolls back.
     */
    boolean claim(String eventId, String type);
}
