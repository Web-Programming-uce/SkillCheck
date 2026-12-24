package ec.edu.uce.skillcheck.core.weekly;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import ec.edu.uce.skillcheck.core.billing.WebhookSignatureVerifier;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** Run explicitly against a disposable loopback PostgreSQL, like AttemptPostgresIT. */
@SpringBootTest
class WeeklySummaryPostgresIT {

    private static final String SECRET = "synthetic-weekly-secret";
    private static final String SCHEMA = "weekly_it_" + UUID.randomUUID().toString().replace("-", "");
    private static final ZoneId ZONE = ZoneId.of("America/Guayaquil");
    private static final List<byte[]> BODIES = new CopyOnWriteArrayList<>();
    private static final HttpServer RECEIVER = startReceiver();
    private static volatile int status = 200;

    @Autowired
    private WeeklySummaryService service;

    @Autowired
    private JdbcTemplate database;

    @Autowired
    private ObjectMapper objectMapper;

    @DynamicPropertySource
    static void configure(DynamicPropertyRegistry properties) {
        String url = System.getenv("SKILLCHECK_TEST_POSTGRES_URL");
        if (url == null || !url.matches("jdbc:postgresql://127\\.0\\.0\\.1:[0-9]+/[a-zA-Z0-9_]+")) {
            throw new IllegalStateException("Provide a disposable loopback database via SKILLCHECK_TEST_POSTGRES_URL.");
        }
        properties.add("spring.datasource.url", () -> url + "?currentSchema=" + SCHEMA);
        properties.add("spring.datasource.username", () -> System.getenv("SKILLCHECK_TEST_POSTGRES_USER"));
        properties.add("spring.datasource.password", () -> System.getenv("SKILLCHECK_TEST_POSTGRES_PASSWORD"));
        properties.add("spring.flyway.schemas", () -> SCHEMA);
        properties.add("skillcheck.environment", () -> "test");
        properties.add("skillcheck.weekly-summary.webhook-url",
                () -> "http://127.0.0.1:" + RECEIVER.getAddress().getPort() + "/");
        properties.add("skillcheck.weekly-summary.webhook-secret", () -> SECRET);
        // Never: each test calls the service itself.
        properties.add("skillcheck.weekly-summary.cron", () -> "-");
    }

    @BeforeEach
    void reset() {
        BODIES.clear();
        status = 200;
        database.update("DELETE FROM processed_events");
        database.update("DELETE FROM attempts");
        database.update("DELETE FROM user_preferences");
    }

    @AfterAll
    static void stopReceiver() {
        RECEIVER.stop(0);
    }

    @Test
    void sendsOnlyOptedInLearnersWithTheActivityOfTheWeek() throws IOException {
        Instant monday = LocalDate.now(ZONE).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
                .atStartOfDay(ZONE).toInstant();
        preference("active", true);
        preference("idle", true);
        preference("declined", false);
        attempt("active", monday.minus(7, ChronoUnit.DAYS), 60);
        attempt("active", monday.minusSeconds(1), 81);
        attempt("active", monday.minus(2, ChronoUnit.DAYS), null);
        attempt("active", monday.minus(7, ChronoUnit.DAYS).minusSeconds(1), 10);
        attempt("active", monday, 10);
        attempt("declined", monday.minus(1, ChronoUnit.DAYS), 99);
        attempt("no-preferences", monday.minus(1, ChronoUnit.DAYS), 99);

        assertThat(service.sendLastWeek()).isEqualTo(WeeklySummaryService.Outcome.SENT);

        JsonNode users = objectMapper.readTree(BODIES.getFirst()).get("users");
        assertThat(users).hasToString("""
                [{"userId":"active","consent":true,"attempts":3,"averageScore":71},\
                {"userId":"idle","consent":true,"attempts":0,"averageScore":null}]""");
    }

    @Test
    void twoReplicasSendOneEvent() throws Exception {
        preference("active", true);
        Callable<WeeklySummaryService.Outcome> run = service::sendLastWeek;

        try (var replicas = Executors.newFixedThreadPool(2)) {
            var outcomes = replicas.invokeAll(List.of(run, run));
            assertThat(List.of(outcomes.get(0).get(), outcomes.get(1).get())).containsExactlyInAnyOrder(
                    WeeklySummaryService.Outcome.SENT, WeeklySummaryService.Outcome.ALREADY_SENT);
        }
        assertThat(BODIES).hasSize(1);
    }

    @Test
    void aFailedDeliveryIsRetriedWithTheSameIdentifier() throws IOException {
        preference("active", true);
        status = 503;
        assertThatThrownBy(service::sendLastWeek).isInstanceOf(WeeklySummaryDeliveryException.class);
        assertThat(database.queryForObject("SELECT count(*) FROM processed_events", Integer.class)).isZero();

        status = 200;
        assertThat(service.sendLastWeek()).isEqualTo(WeeklySummaryService.Outcome.SENT);
        assertThat(service.sendLastWeek()).isEqualTo(WeeklySummaryService.Outcome.ALREADY_SENT);

        assertThat(BODIES).hasSize(2);
        assertThat(objectMapper.readTree(BODIES.get(0)).get("eventId"))
                .isEqualTo(objectMapper.readTree(BODIES.get(1)).get("eventId"));
    }

    private void preference(String user, boolean optIn) {
        database.update("INSERT INTO user_preferences (user_id, weekly_report_opt_in) VALUES (?, ?)", user, optIn);
    }

    private void attempt(String user, Instant createdAt, Integer score) {
        UUID id = UUID.randomUUID();
        database.update("""
                INSERT INTO attempts (id, user_id, challenge_id, language, status, idempotency_key, created_at, expires_at)
                VALUES (?, ?, 'intro', 'ES', ?, ?, ?, now())""",
                id, user, score == null ? "CREATED" : "SCORED", UUID.randomUUID(), Timestamp.from(createdAt));
        if (score != null) {
            database.update("""
                    INSERT INTO scores (attempt_id, total, rank, duration_score, filler_score, clarity_score, word_count,
                        fillers_per_100, transcript, tip, stt_method, llm_method, prompt_version, rubric_version,
                        fillers_confirmed_json, clarity_json)
                    VALUES (?, ?, 'GOLD', 1, 1, 1, 1, 1, 'private text', 'tip', 'fake', 'rules', 'v1', 'v1', '[]', '{}')""",
                    id, score);
        }
    }

    private static HttpServer startReceiver() {
        try {
            HttpServer receiver = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            receiver.createContext("/", exchange -> {
                byte[] body = exchange.getRequestBody().readAllBytes();
                new WebhookSignatureVerifier("").verify(
                        SECRET, body, exchange.getRequestHeaders().getFirst(WeeklySummaryClient.SIGNATURE_HEADER));
                BODIES.add(body);
                byte[] answer = "{\"received\":true}".getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(status, answer.length);
                exchange.getResponseBody().write(answer);
                exchange.close();
            });
            receiver.start();
            return receiver;
        } catch (IOException error) {
            throw new UncheckedIOException(error);
        }
    }
}
