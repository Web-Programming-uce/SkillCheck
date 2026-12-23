package ec.edu.uce.skillcheck.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.reactive.server.WebTestClient;

/**
 * Keeps the conditions behind two accepted risks in docs/security/dependency-review.md. If one of
 * these tests fails, the matching exception is no longer valid.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class GatewayExposureTest {
    @LocalServerPort
    private int port;

    private WebTestClient client;

    @BeforeEach
    void setUp() {
        client = WebTestClient.bindToServer().baseUrl("http://127.0.0.1:" + port).build();
    }

    /** CVE-2026-47893: Spring puts the request headers in the reason of a failed handshake. */
    @Test
    void failedWebSocketHandshakeDoesNotReturnRequestHeaders() {
        client.get().uri("/ws/attempts")
                .header(HttpHeaders.AUTHORIZATION, "Bearer header-probe")
                .exchange().expectStatus().isBadRequest()
                .expectBody(String.class)
                .value(body -> assertThat(body).contains("Bad Request").doesNotContain("header-probe"));
    }

    /** CVE-2026-59284: the environment endpoint must stay closed for reading and writing. */
    @Test
    void environmentEndpointIsNotExposed() {
        client.get().uri("/actuator/env").exchange().expectStatus().isNotFound();
        client.post().uri("/actuator/env").contentType(MediaType.APPLICATION_JSON)
                .bodyValue("{\"name\":\"probe\",\"value\":\"probe\"}")
                .exchange().expectStatus().isNotFound();
    }
}
