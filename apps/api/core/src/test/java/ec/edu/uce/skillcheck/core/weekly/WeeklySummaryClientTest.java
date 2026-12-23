package ec.edu.uce.skillcheck.core.weekly;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.sun.net.httpserver.HttpServer;
import ec.edu.uce.skillcheck.core.billing.WebhookSignatureVerifier;
import ec.edu.uce.skillcheck.core.error.InvalidWebhookSignatureException;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.converter.json.Jackson2ObjectMapperBuilder;

/**
 * Sends to a loopback server and checks the received bytes with the real verifier.
 */
class WeeklySummaryClientTest {

    private static final String SECRET = "synthetic-weekly-secret";
    private static final WeeklySummaryEvent EVENT = new WeeklySummaryEvent(
            "weekly-practice-summary:2026-W51",
            WeeklySummaryEvent.TYPE,
            Instant.parse("2026-12-14T05:00:00Z"),
            Instant.parse("2026-12-21T05:00:00Z"),
            List.of(new WeeklySummaryEvent.Learner("user-1", true, 3, 78),
                    new WeeklySummaryEvent.Learner("user-2", true, 0, null)));

    private final ObjectMapper objectMapper = Jackson2ObjectMapperBuilder.json()
            .featuresToDisable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS).build();
    private HttpServer receiver;
    private volatile int status = 200;
    private volatile String answer = "{\"received\":true,\"deliveredCount\":2}";
    private volatile byte[] body;
    private volatile String signature;

    @BeforeEach
    void startReceiver() throws IOException {
        receiver = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        receiver.createContext("/", exchange -> {
            body = exchange.getRequestBody().readAllBytes();
            signature = exchange.getRequestHeaders().getFirst(WeeklySummaryClient.SIGNATURE_HEADER);
            byte[] response = answer.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, response.length);
            exchange.getResponseBody().write(response);
            exchange.close();
        });
        receiver.start();
    }

    @AfterEach
    void stopReceiver() {
        receiver.stop(0);
    }

    @Test
    void theSignaturePassesTheSharedVerifierAndCoversTheBody() {
        client(url(), SECRET).send(EVENT);

        WebhookSignatureVerifier verifier = new WebhookSignatureVerifier("");
        verifier.verify(SECRET, body, signature);
        byte[] tampered = new String(body, StandardCharsets.UTF_8).replace("user-1", "user-9")
                .getBytes(StandardCharsets.UTF_8);
        assertThatThrownBy(() -> verifier.verify(SECRET, tampered, signature))
                .isInstanceOf(InvalidWebhookSignatureException.class);
        assertThatThrownBy(() -> verifier.verify("another-secret", body, signature))
                .isInstanceOf(InvalidWebhookSignatureException.class);
    }

    @Test
    void theBodyHasOnlyTheAgreedFields() throws IOException {
        client(url(), SECRET).send(EVENT);

        JsonNode json = objectMapper.readTree(body);
        assertThat(json.fieldNames()).toIterable().containsExactlyInAnyOrder("eventId", "type", "from", "to", "users");
        assertThat(json.get("from").asText()).isEqualTo("2026-12-14T05:00:00Z");
        assertThat(json.get("users").get(0).fieldNames()).toIterable()
                .containsExactlyInAnyOrder("userId", "consent", "attempts", "averageScore");
        assertThat(json.get("users").get(1).get("averageScore").isNull()).isTrue();
        assertThat(new String(body, StandardCharsets.UTF_8)).doesNotContain(SECRET);
    }

    @Test
    void aRejectionIsAFailureThatDoesNotLeakTheUrlOrTheAnswer() {
        status = 401;
        answer = "{\"received\":false,\"detail\":\"private\"}";

        assertThatThrownBy(() -> client(url(), SECRET).send(EVENT))
                .isInstanceOf(WeeklySummaryDeliveryException.class)
                .hasNoCause()
                .message().doesNotContain("127.0.0.1").doesNotContain("private").doesNotContain(SECRET);
    }

    @Test
    void anAnswerWithoutConfirmationIsAFailure() {
        answer = "{}";

        assertThatThrownBy(() -> client(url(), SECRET).send(EVENT))
                .isInstanceOf(WeeklySummaryDeliveryException.class);
    }

    @Test
    void anUnreachableReceiverIsAFailure() {
        String url = url();
        receiver.stop(0);

        assertThatThrownBy(() -> client(url, SECRET).send(EVENT))
                .isInstanceOf(WeeklySummaryDeliveryException.class);
    }

    @Test
    void bothTheUrlAndTheSecretAreRequired() {
        assertThat(client(url(), SECRET).isConfigured()).isTrue();
        assertThat(client(url(), "").isConfigured()).isFalse();
        assertThat(client("", SECRET).isConfigured()).isFalse();
    }

    private String url() {
        return "http://127.0.0.1:" + receiver.getAddress().getPort() + "/webhook/weekly-practice-summary";
    }

    private WeeklySummaryClient client(String url, String secret) {
        return new WeeklySummaryClient(objectMapper, url, secret, Clock.systemUTC());
    }
}
