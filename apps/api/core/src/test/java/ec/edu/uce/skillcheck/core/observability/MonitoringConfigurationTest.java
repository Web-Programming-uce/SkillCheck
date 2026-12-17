package ec.edu.uce.skillcheck.core.observability;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import ec.edu.uce.skillcheck.core.error.GlobalExceptionHandler;
import io.sentry.AsyncHttpTransportFactory;
import io.sentry.Attachment;
import io.sentry.Breadcrumb;
import io.sentry.Hint;
import io.sentry.IScopes;
import io.sentry.ITransportFactory;
import io.sentry.RequestDetails;
import io.sentry.Sentry;
import io.sentry.SentryEvent;
import io.sentry.protocol.Request;
import io.sentry.protocol.User;
import io.sentry.spring.boot.jakarta.SentryAutoConfiguration;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.zip.GZIPInputStream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.autoconfigure.web.servlet.DispatcherServletAutoConfiguration;
import org.springframework.boot.autoconfigure.web.servlet.ServletWebServerFactoryAutoConfiguration;
import org.springframework.boot.autoconfigure.web.servlet.WebMvcAutoConfiguration;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.web.servlet.context.ServletWebServerApplicationContext;
import org.springframework.context.annotation.Import;
import org.springframework.context.support.GenericApplicationContext;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

class MonitoringConfigurationTest {
    private static final String SHA = "a".repeat(40);
    private static final String DSN = "https://" + "b".repeat(32) + "@ingest.example.test/42";

    @AfterEach
    void closeSentry() {
        Sentry.close();
    }

    @Test
    void refusesInvalidOrUnconfiguredMonitoring() {
        var environment = new MockEnvironment();
        var processor = new MonitoringEnvironment();
        processor.postProcessEnvironment(environment, null);
        assertThat(environment.getProperty("sentry.enabled", Boolean.class)).isFalse();
        environment.setProperty("SENTRY_DSN", DSN.replace("https:", "http:"));
        environment.setProperty("SKILLCHECK_BUILD_SHA", SHA);
        processor.postProcessEnvironment(environment, null);
        assertThat(environment.getProperty("sentry.dsn")).isEmpty();
        environment.setProperty("SENTRY_DSN", DSN);
        processor.postProcessEnvironment(environment, null);
        assertThat(environment.getProperty("sentry.dsn")).isEqualTo(DSN);
        assertThat(environment.getProperty("sentry.release")).isEqualTo(SHA);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "malformed", "https://example.test:99999/42"})
    void springStartsWithMonitoringDisabled(String dsn) {
        ITransportFactory unexpectedTransport = (options, request) -> {
            throw new AssertionError("Disabled monitoring must never create a transport");
        };
        try (var context = new SpringApplicationBuilder(SdkConfiguration.class).web(WebApplicationType.NONE)
                .initializers(app -> ((GenericApplicationContext) app).registerBean(
                        ITransportFactory.class, () -> unexpectedTransport))
                .run("--SENTRY_DSN=" + dsn, "--SKILLCHECK_BUILD_SHA=" + SHA)) {
            assertThat(context.getEnvironment().getProperty("sentry.enabled", Boolean.class)).isFalse();
            assertThat(Sentry.isEnabled()).isFalse();
        }
    }

    @Test
    void springSdkPostsSanitizedEnvelopesAndKeepsSendingAfterHttpFailure() throws Exception {
        var bodies = new LinkedBlockingQueue<String>();
        var responses = new AtomicInteger();
        var receiver = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        receiver.createContext("/api/42/envelope/", exchange -> {
            try (exchange; var body = new GZIPInputStream(exchange.getRequestBody())) {
                bodies.add(new String(body.readAllBytes(), StandardCharsets.UTF_8));
                exchange.sendResponseHeaders(responses.getAndIncrement() == 0 ? 503 : 200, -1);
            }
        });
        receiver.start();
        String endpoint = "http://127.0.0.1:" + receiver.getAddress().getPort() + "/api/42/envelope/";
        // Send the actual SDK HTTP transport to an isolated receiver for testing only.
        ITransportFactory transport = (options, request) -> new AsyncHttpTransportFactory()
                .create(options, new RequestDetails(endpoint, request.getHeaders()));
        try {
            try (var context = new SpringApplicationBuilder(SdkConfiguration.class).web(WebApplicationType.SERVLET)
                    .initializers(app -> ((GenericApplicationContext) app).registerBean(ITransportFactory.class, () -> transport))
                    .run("--SENTRY_DSN=" + DSN, "--SKILLCHECK_BUILD_SHA=" + SHA, "--SKILLCHECK_ENV=qa",
                            "--server.address=127.0.0.1", "--server.port=0")) {
                assertThat(context.getBeansOfType(IScopes.class)).hasSize(1);
                var scopes = context.getBean(IScopes.class);
                assertThat(scopes.isEnabled()).isTrue();
                assertThat(scopes.getOptions().isTracingEnabled()).isFalse();
                assertThat(scopes.getOptions().getTracePropagationTargets()).isEmpty();
                var json = new ObjectMapper();
                int port = ((ServletWebServerApplicationContext) context).getWebServer().getPort();
                try (var client = HttpClient.newHttpClient()) {
                    var failedRequest = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/test-error?code=CANARY_CODE"))
                            .header("Authorization", "Bearer CANARY_BEARER").header("Cookie", "sid=CANARY_COOKIE").build();
                    var response = client.send(failedRequest, HttpResponse.BodyHandlers.ofString());
                    assertThat(response.statusCode()).isEqualTo(500);
                    assertThat(response.body()).doesNotContain("CANARY_");
                    scopes.flush(5000);
                    assertEnvelope(bodies.poll(5, TimeUnit.SECONDS), json);

                    var healthyRequest = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/test-ok")).build();
                    assertThat(client.send(healthyRequest, HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(200);
                }
                var hint = Hint.withAttachment(new Attachment("CANARY_ATTACHMENT".getBytes(StandardCharsets.UTF_8), "test.txt"));
                var id = scopes.captureEvent(sensitiveEvent(), hint);
                scopes.flush(5000);
                assertThat(assertEnvelope(bodies.poll(5, TimeUnit.SECONDS), json)).isEqualTo(id.toString());
                assertThat(responses).hasValue(2);
                assertThat(bodies).isEmpty();
            }
        } finally {
            receiver.stop(0);
        }
    }

    private static String assertEnvelope(String body, ObjectMapper json) throws Exception {
        assertThat(body).isNotNull().doesNotContain("CANARY_");
        List<String> lines = body.lines().toList();
        assertThat(lines).hasSize(3);
        var header = json.readTree(lines.get(0));
        assertThat(json.readTree(lines.get(1)).path("type").asText()).isEqualTo("event");
        var payload = json.readTree(lines.get(2));
        String id = payload.path("event_id").asText();
        assertThat(id).matches("[a-f0-9]{32}").isEqualTo(header.path("event_id").asText());
        assertThat(payload.path("release").asText()).isEqualTo(SHA);
        assertThat(payload.path("environment").asText()).isEqualTo("qa");
        assertThat(payload.path("platform").asText()).isEqualTo("java");
        assertThat(payload.at("/exception/values/0/type").asText()).isEqualTo("IllegalStateException");
        return id;
    }

    private static SentryEvent sensitiveEvent() {
        var event = new SentryEvent(new IllegalStateException("CANARY_EXCEPTION"));
        var request = new Request();
        request.setUrl("https://example.test/?code=CANARY_QUERY&access_token=CANARY_ACCESS");
        request.setHeaders(Map.of("Authorization", "CANARY_BEARER", "Cookie", "CANARY_HEADER"));
        request.setCookies("CANARY_COOKIE");
        request.setData(Map.of("nested", List.of(Map.of("transcript", "CANARY_TRANSCRIPT", "password", "CANARY_PASSWORD"))));
        event.setRequest(request);
        var user = new User();
        user.setEmail("CANARY_EMAIL");
        user.setId("CANARY_ID");
        event.setUser(user);
        event.setExtra("payload", Map.of("audio", "CANARY_AUDIO", "refresh_token", "CANARY_REFRESH"));
        event.addBreadcrumb(new Breadcrumb("CANARY_BREADCRUMB"));
        event.setTransaction("CANARY_TRANSACTION");
        return event;
    }

    @TestConfiguration(proxyBeanMethods = false)
    @ImportAutoConfiguration({SentryAutoConfiguration.class, ServletWebServerFactoryAutoConfiguration.class,
            DispatcherServletAutoConfiguration.class, WebMvcAutoConfiguration.class})
    @Import({MonitoringConfiguration.class, GlobalExceptionHandler.class, SyntheticController.class})
    static class SdkConfiguration { }

    @RestController
    static class SyntheticController {
        @GetMapping("/test-error")
        String error() {
            throw new IllegalStateException("CANARY_CONTROLLER_EXCEPTION");
        }

        @GetMapping("/test-ok")
        String healthy() {
            return "ok";
        }
    }
}
