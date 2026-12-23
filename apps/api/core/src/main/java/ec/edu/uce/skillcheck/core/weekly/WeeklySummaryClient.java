package ec.edu.uce.skillcheck.core.weekly;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import ec.edu.uce.skillcheck.core.billing.WebhookSignatureVerifier;
import java.net.URI;
import java.time.Clock;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Posts the weekly event to n8n with {@code X-SkillCheck-Signature}, the scheme that
 * {@link WebhookSignatureVerifier} checks. The URL and the secret come from the environment; if
 * either is empty the producer is off.
 */
@Component
public class WeeklySummaryClient {

    static final String SIGNATURE_HEADER = "X-SkillCheck-Signature";

    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final String webhookUrl;
    private final String secret;
    private final Clock clock;

    @Autowired
    public WeeklySummaryClient(
            ObjectMapper objectMapper,
            @Value("${skillcheck.weekly-summary.webhook-url:}") String webhookUrl,
            @Value("${skillcheck.weekly-summary.webhook-secret:}") String secret) {
        this(objectMapper, webhookUrl, secret, Clock.systemUTC());
    }

    WeeklySummaryClient(ObjectMapper objectMapper, String webhookUrl, String secret, Clock clock) {
        SimpleClientHttpRequestFactory requests = new SimpleClientHttpRequestFactory();
        requests.setConnectTimeout(Duration.ofSeconds(3));
        requests.setReadTimeout(Duration.ofSeconds(10));
        this.restClient = RestClient.builder().requestFactory(requests).build();
        this.objectMapper = objectMapper;
        this.webhookUrl = webhookUrl;
        this.secret = secret;
        this.clock = clock;
    }

    public boolean isConfigured() {
        return !webhookUrl.isBlank() && !secret.isBlank();
    }

    /**
     * Returns only when the receiver confirms the event, as new or as already received.
     */
    public void send(WeeklySummaryEvent event) {
        byte[] body = serialize(event);
        Receipt receipt;
        try {
            receipt = restClient.post()
                    .uri(URI.create(webhookUrl))
                    .contentType(MediaType.APPLICATION_JSON)
                    .header(SIGNATURE_HEADER, WebhookSignatureVerifier.sign(secret, clock.instant(), body))
                    .body(body)
                    .retrieve()
                    .body(Receipt.class);
        } catch (RestClientException | IllegalArgumentException ex) {
            // The cause can carry the URL or the response body, so only its type is kept.
            throw new WeeklySummaryDeliveryException(
                    "The weekly event was not delivered (" + ex.getClass().getSimpleName() + ").");
        }
        if (receipt == null || !receipt.received()) {
            throw new WeeklySummaryDeliveryException("The receiver did not confirm the weekly event.");
        }
    }

    private byte[] serialize(WeeklySummaryEvent event) {
        try {
            return objectMapper.writeValueAsBytes(event);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("The weekly event could not be serialized.", ex);
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record Receipt(boolean received) {
    }
}
