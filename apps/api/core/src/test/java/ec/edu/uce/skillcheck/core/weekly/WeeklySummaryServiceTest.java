package ec.edu.uce.skillcheck.core.weekly;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import ec.edu.uce.skillcheck.core.weekly.WeeklySummaryEvent.Learner;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class WeeklySummaryServiceTest {

    private static final ZoneId QUITO = ZoneId.of("America/Guayaquil");
    private static final Instant FROM = Instant.parse("2026-12-14T05:00:00Z");
    private static final Instant TO = Instant.parse("2026-12-21T05:00:00Z");
    private static final String EVENT_ID = "weekly-practice-summary:2026-W51";

    private final WeeklySummaryRepository repository = mock(WeeklySummaryRepository.class);
    private final WeeklySummaryClient client = mock(WeeklySummaryClient.class);

    @BeforeEach
    void configured() {
        when(client.isConfigured()).thenReturn(true);
        when(repository.claim(any(), any())).thenReturn(true);
    }

    @Test
    void sendsTheLastCompleteLocalWeek() {
        Learner learner = new Learner("user-1", true, 3, 78);
        when(repository.findOptedIn(FROM, TO)).thenReturn(List.of(learner));

        assertThat(serviceAt("2026-12-21T13:00:00Z").sendLastWeek()).isEqualTo(WeeklySummaryService.Outcome.SENT);

        ArgumentCaptor<WeeklySummaryEvent> event = ArgumentCaptor.forClass(WeeklySummaryEvent.class);
        verify(client).send(event.capture());
        assertThat(event.getValue())
                .isEqualTo(new WeeklySummaryEvent(EVENT_ID, "weekly.practice-summary", FROM, TO, List.of(learner)));
    }

    @Test
    void sundayNightInEcuadorStillBelongsToTheOpenWeek() {
        // 03:00 UTC on Monday 21 December is 22:00 on Sunday in Ecuador.
        when(repository.findOptedIn(any(), any())).thenReturn(List.of(new Learner("user-1", true, 3, 78)));
        serviceAt("2026-12-21T03:00:00Z").sendLastWeek();

        verify(repository).claim("weekly-practice-summary:2026-W50", WeeklySummaryEvent.TYPE);
    }

    @Test
    void aLearnerWithoutConsentNeverReachesTheEvent() {
        when(repository.findOptedIn(FROM, TO)).thenReturn(List.of(
                new Learner("opted-in", true, 1, 60), new Learner("opted-out", false, 5, 90)));

        serviceAt("2026-12-21T13:00:00Z").sendLastWeek();

        ArgumentCaptor<WeeklySummaryEvent> event = ArgumentCaptor.forClass(WeeklySummaryEvent.class);
        verify(client).send(event.capture());
        assertThat(event.getValue().users()).extracting(Learner::userId).containsExactly("opted-in");
    }

    @Test
    void anEventAlreadyClaimedIsNotSentAgain() {
        when(repository.findOptedIn(FROM, TO)).thenReturn(List.of(new Learner("user-1", true, 3, 78)));
        when(repository.claim(EVENT_ID, WeeklySummaryEvent.TYPE)).thenReturn(false);

        assertThat(serviceAt("2026-12-21T14:00:00Z").sendLastWeek())
                .isEqualTo(WeeklySummaryService.Outcome.ALREADY_SENT);
        verify(client, never()).send(any());
    }

    @Test
    void nothingIsSentWithoutOptedInLearners() {
        assertThat(serviceAt("2026-12-21T13:00:00Z").sendLastWeek())
                .isEqualTo(WeeklySummaryService.Outcome.NO_OPTED_IN_LEARNERS);
        verify(repository, never()).claim(any(), any());
        verify(client, never()).send(any());
    }

    @Test
    void withoutConfigurationNoLearnerDataIsRead() {
        when(client.isConfigured()).thenReturn(false);

        assertThat(serviceAt("2026-12-21T13:00:00Z").sendLastWeek())
                .isEqualTo(WeeklySummaryService.Outcome.DISABLED);
        verifyNoInteractions(repository);
    }

    @Test
    void aDeliveryFailureReachesTheTransactionAndTheJobSurvivesIt() {
        when(repository.findOptedIn(any(), any())).thenReturn(List.of(new Learner("user-1", true, 0, null)));
        doThrow(new WeeklySummaryDeliveryException("down")).when(client).send(any());
        WeeklySummaryService service = serviceAt("2026-12-21T13:00:00Z");

        assertThatThrownBy(service::sendLastWeek).isInstanceOf(WeeklySummaryDeliveryException.class);
        new WeeklySummaryJob(service).run();
    }

    @Test
    void theIdentifierUsesTheIsoWeekYear() {
        assertThat(WeeklySummaryService.eventId(LocalDate.of(2026, 12, 28)))
                .isEqualTo("weekly-practice-summary:2026-W53");
        assertThat(WeeklySummaryService.eventId(LocalDate.of(2027, 1, 4)))
                .isEqualTo("weekly-practice-summary:2027-W01");
    }

    private WeeklySummaryService serviceAt(String instant) {
        return new WeeklySummaryService(
                repository, client, QUITO, Clock.fixed(Instant.parse(instant), ZoneOffset.UTC));
    }
}
