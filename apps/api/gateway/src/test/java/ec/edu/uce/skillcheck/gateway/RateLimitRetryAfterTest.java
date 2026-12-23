package ec.edu.uce.skillcheck.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.InetSocketAddress;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.cloud.gateway.filter.ratelimit.RedisRateLimiter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;
import reactor.core.publisher.Mono;

/**
 * SK-501-07: a request rejected by the limiter tells the client when to retry. The Redis answer is
 * replaced by a fixed decision, so the test needs no Redis and does not depend on timing. The live
 * bucket is covered by {@code tests/security/rate-limit.test.mjs}.
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
            "spring.main.allow-bean-definition-overriding=true",
            "skillcheck.gateway.rate-limit.enabled=true",
            "skillcheck.gateway.rate-limit.replenish-rate=2",
            "skillcheck.gateway.rate-limit.burst-capacity=5",
            "skillcheck.gateway.rate-limit.requested-tokens=5"
        })
class RateLimitRetryAfterTest {
    private static final AtomicInteger UPSTREAM_CALLS = new AtomicInteger();
    private static final HttpServer UPSTREAM = startUpstream();
    private static volatile boolean allowed;

    @LocalServerPort
    private int port;

    private WebTestClient client;

    @TestConfiguration(proxyBeanMethods = false)
    static class FixedDecision {
        @Bean
        @Primary
        RedisRateLimiter skillcheckRedisRateLimiter() {
            return new RedisRateLimiter(2, 5, 5) {
                @Override
                public Mono<Response> isAllowed(String routeId, String id) {
                    return Mono.just(new Response(allowed, Map.of(REMAINING_HEADER, "0")));
                }
            };
        }
    }

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("GATEWAY_UPSTREAM_URL", () -> "http://127.0.0.1:" + UPSTREAM.getAddress().getPort());
    }

    @BeforeEach
    void setUp() {
        UPSTREAM_CALLS.set(0);
        client = WebTestClient.bindToServer().baseUrl("http://127.0.0.1:" + port).build();
    }

    @AfterAll
    static void stopUpstream() {
        UPSTREAM.stop(0);
    }

    @Test
    void rejectedRequestCarriesRetryAfterAndNeverReachesCore() {
        allowed = false;

        client.get().uri("/api/v1/challenges").header(HttpHeaders.ORIGIN, "https://localhost")
                .exchange().expectStatus().isEqualTo(HttpStatus.TOO_MANY_REQUESTS)
                // 5 tokens at 2 per second need 2.5 seconds, rounded up.
                .expectHeader().valueEquals(HttpHeaders.RETRY_AFTER, "3")
                .expectHeader().valueEquals(RedisRateLimiter.REMAINING_HEADER, "0")
                .expectHeader().exists(RequestIdFilter.HEADER)
                .expectHeader().value(HttpHeaders.ACCESS_CONTROL_EXPOSE_HEADERS, exposed ->
                        assertThat(exposed).contains(HttpHeaders.RETRY_AFTER));

        assertThat(UPSTREAM_CALLS).hasValue(0);
    }

    @Test
    void allowedRequestHasNoRetryAfter() {
        allowed = true;

        client.get().uri("/api/v1/challenges").exchange().expectStatus().isOk()
                .expectHeader().doesNotExist(HttpHeaders.RETRY_AFTER);

        assertThat(UPSTREAM_CALLS).hasValue(1);
    }

    @Test
    void upstream429IsNotRewritten() {
        allowed = true;

        client.get().uri("/api/v1/busy").exchange().expectStatus().isEqualTo(HttpStatus.TOO_MANY_REQUESTS)
                .expectHeader().doesNotExist(HttpHeaders.RETRY_AFTER);
    }

    @Test
    void waitIsAtLeastOneSecond() {
        assertThat(RateLimitConfiguration.retryAfterSeconds(10, 1)).isEqualTo(1);
        assertThat(RateLimitConfiguration.retryAfterSeconds(1, 60)).isEqualTo(60);
        assertThat(RateLimitConfiguration.retryAfterSeconds(2, 5)).isEqualTo(3);
    }

    private static HttpServer startUpstream() {
        try {
            HttpServer upstream = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            upstream.createContext("/api/v1/", exchange -> {
                UPSTREAM_CALLS.incrementAndGet();
                exchange.sendResponseHeaders(exchange.getRequestURI().getPath().endsWith("/busy") ? 429 : 200, -1);
                exchange.close();
            });
            upstream.start();
            return upstream;
        } catch (IOException error) {
            throw new UncheckedIOException(error);
        }
    }
}
