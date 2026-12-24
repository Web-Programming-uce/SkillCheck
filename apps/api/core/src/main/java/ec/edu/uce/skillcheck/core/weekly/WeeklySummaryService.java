package ec.edu.uce.skillcheck.core.weekly;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.IsoFields;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Builds and delivers the event of the last complete week (Monday to Monday).
 */
@Service
public class WeeklySummaryService {

    /** Outcome of one run. */
    public enum Outcome { DISABLED, NO_OPTED_IN_LEARNERS, ALREADY_SENT, SENT }

    private final WeeklySummaryRepository repository;
    private final WeeklySummaryClient client;
    private final ZoneId zone;
    private final Clock clock;

    @Autowired
    public WeeklySummaryService(
            WeeklySummaryRepository repository,
            WeeklySummaryClient client,
            @Value("${skillcheck.weekly-summary.zone:America/Guayaquil}") ZoneId zone) {
        this(repository, client, zone, Clock.systemUTC());
    }

    WeeklySummaryService(WeeklySummaryRepository repository, WeeklySummaryClient client, ZoneId zone, Clock clock) {
        this.repository = repository;
        this.client = client;
        this.zone = zone;
        this.clock = clock;
    }

    /**
     * The claim and the delivery share one transaction: a failed delivery rolls the claim back, so
     * the next run retries with the same event identifier. If the receiver accepted the event but
     * the answer was lost, that retry is a duplicate for the receiver and is not delivered twice.
     */
    @Transactional
    public Outcome sendLastWeek() {
        if (!client.isConfigured()) {
            return Outcome.DISABLED;
        }
        LocalDate thisMonday = LocalDate.now(clock.withZone(zone))
                .with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate lastMonday = thisMonday.minusWeeks(1);
        Instant from = lastMonday.atStartOfDay(zone).toInstant();
        Instant to = thisMonday.atStartOfDay(zone).toInstant();
        List<WeeklySummaryEvent.Learner> learners = repository.findOptedIn(from, to).stream()
                .filter(WeeklySummaryEvent.Learner::consent)
                .toList();
        if (learners.isEmpty()) {
            return Outcome.NO_OPTED_IN_LEARNERS;
        }
        String eventId = eventId(lastMonday);
        if (!repository.claim(eventId, WeeklySummaryEvent.TYPE)) {
            return Outcome.ALREADY_SENT;
        }
        client.send(new WeeklySummaryEvent(eventId, WeeklySummaryEvent.TYPE, from, to, learners));
        return Outcome.SENT;
    }

    static String eventId(LocalDate monday) {
        return "weekly-practice-summary:%d-W%02d".formatted(
                monday.get(IsoFields.WEEK_BASED_YEAR), monday.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR));
    }
}
