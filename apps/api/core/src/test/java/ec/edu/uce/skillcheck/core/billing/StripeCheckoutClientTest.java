package ec.edu.uce.skillcheck.core.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import ec.edu.uce.skillcheck.core.error.BillingNotConfiguredException;
import ec.edu.uce.skillcheck.core.error.BillingProviderException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.http.client.MockClientHttpRequest;
import org.springframework.test.web.client.ExpectedCount;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.client.RequestMatcher;
import org.springframework.web.client.RestClient;

class StripeCheckoutClientTest {

    private static final String API_BASE = "https://api.stripe.com";
    private static final String SUCCESS_URL = "https://app.example/#/premium";
    private static final String CANCEL_URL = "https://app.example/#/premium?checkout=cancelled";

    private final RestClient.Builder builder = RestClient.builder();
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

    private StripeCheckoutClient client(String secretKey, String successUrl, String cancelUrl) {
        return new StripeCheckoutClient(
                builder, secretKey, API_BASE, successUrl, cancelUrl, 990, "usd");
    }

    @Test
    void postsTheStripeFormAndReturnsTheSession() {
        AtomicReference<Map<String, String>> captured = new AtomicReference<>();
        RequestMatcher requestMatcher = request -> {
            assertThat(request.getURI().toString()).isEqualTo("https://api.stripe.com/v1/checkout/sessions");
            assertThat(request.getMethod()).isEqualTo(HttpMethod.POST);
            assertThat(request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION)).isEqualTo("Bearer sk_test_abc");
            assertThat(request.getHeaders().getFirst(HttpHeaders.CONTENT_TYPE))
                    .startsWith(MediaType.APPLICATION_FORM_URLENCODED_VALUE);
            String body = ((MockClientHttpRequest) request).getBodyAsString();
            captured.set(parseForm(body));
        };
        server.expect(ExpectedCount.once(), requestMatcher)
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess(
                        "{\"livemode\":false,\"id\":\"cs_test_1\",\"url\":\"https://checkout.stripe.com/c/pay/cs_test_1\"}",
                        MediaType.APPLICATION_JSON));

        CheckoutSessionResponse response = client("sk_test_abc", SUCCESS_URL, CANCEL_URL).create("user-1");

        server.verify();
        assertThat(response.checkoutUrl()).isEqualTo("https://checkout.stripe.com/c/pay/cs_test_1");
        assertThat(response.sessionId()).isEqualTo("cs_test_1");
        assertThat(captured.get())
                .containsEntry("mode", "payment")
                .containsEntry("success_url", SUCCESS_URL)
                .containsEntry("cancel_url", CANCEL_URL)
                .containsEntry("client_reference_id", "user-1")
                .containsEntry("metadata[userId]", "user-1")
                .containsEntry("line_items[0][quantity]", "1")
                .containsEntry("line_items[0][price_data][currency]", "usd")
                .containsEntry("line_items[0][price_data][unit_amount]", "990")
                .containsEntry("line_items[0][price_data][product_data][name]", "SkillCheck Premium (test)");
    }

    @ParameterizedTest
    @ValueSource(strings = {"/pay/", "/g/pay/"})
    void acceptsHostedCheckoutPathVariants(String path) {
        String url = "https://checkout.stripe.com" + path + "cs_test_2#provider-fragment";
        server.expect(ExpectedCount.once(), request -> { })
                .andRespond(withSuccess(
                        "{\"livemode\":false,\"id\":\"cs_test_2\",\"url\":\"%s\"}".formatted(url),
                        MediaType.APPLICATION_JSON));

        CheckoutSessionResponse response = client("sk_test_abc", SUCCESS_URL, CANCEL_URL).create("user-1");

        server.verify();
        assertThat(response.checkoutUrl()).isEqualTo(url);
    }

    @Test
    void blankSecretKeyDisablesTheClient() {
        assertThatThrownBy(() -> client(" ", SUCCESS_URL, CANCEL_URL).create("user-1"))
                .isInstanceOf(BillingNotConfiguredException.class);
        server.verify();
    }

    @Test
    void nonHttpsReturnUrlsAreRejected() {
        assertThatThrownBy(() -> client("sk_test_abc", "http://app.example/#/premium", CANCEL_URL).create("user-1"))
                .isInstanceOf(BillingNotConfiguredException.class);
        assertThatThrownBy(() -> client("sk_test_abc", SUCCESS_URL, "http://app.example/cancel").create("user-1"))
                .isInstanceOf(BillingNotConfiguredException.class);
        assertThatThrownBy(() -> client("sk_test_abc", "not a url", CANCEL_URL).create("user-1"))
                .isInstanceOf(BillingNotConfiguredException.class);
        server.verify();
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "https://checkout.stripe.com.evil.example/g/pay/cs_test_3",
            "https://guest@checkout.stripe.com/g/pay/cs_test_3",
            "http://checkout.stripe.com/g/pay/cs_test_3",
            "https://checkout.stripe.com/g/pay/cs_test_other",
            "https://checkout.stripe.com/g/pay/cs_test_3/extra"
    })
    void unexpectedCheckoutDestinationIsRejected(String url) {
        server.expect(ExpectedCount.once(), request -> { })
                .andRespond(withSuccess(
                        "{\"livemode\":false,\"id\":\"cs_test_3\",\"url\":\"%s\"}".formatted(url),
                        MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> client("sk_test_abc", SUCCESS_URL, CANCEL_URL).create("user-1"))
                .isInstanceOf(BillingProviderException.class);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "null", "true", "\"false\"", "0"})
    void providerMustExplicitlyReturnBooleanFalse(String mode) {
        String testMode = mode.isEmpty() ? "" : ",\"livemode\":" + mode;
        String body = """
                {"id":"cs_test_1","url":"https://checkout.stripe.com/pay/cs_test_1"%s}
                """.formatted(testMode);
        server.expect(request -> { }).andRespond(withSuccess(body, MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> client("sk_test_abc", SUCCESS_URL, CANCEL_URL).create("user-1"))
                .isInstanceOf(BillingProviderException.class);
    }

    @Test
    void liveKeyIsRejectedBeforeContactingStripe() {
        assertThatThrownBy(() -> client("sk_live_placeholder", SUCCESS_URL, CANCEL_URL).create("user-1"))
                .isInstanceOf(BillingNotConfiguredException.class);
        server.verify();
    }

    @Test
    void providerFailuresDoNotLeakTheSecretKey() {
        server.expect(ExpectedCount.once(), request -> { }).andRespond(withServerError());

        assertThatThrownBy(() -> client("sk_test_abc", SUCCESS_URL, CANCEL_URL).create("user-1"))
                .isInstanceOf(BillingProviderException.class)
                .hasMessageNotContaining("sk_test_abc");
    }

    private static Map<String, String> parseForm(String body) {
        Map<String, String> values = new LinkedHashMap<>();
        for (String pair : body.split("&")) {
            String[] parts = pair.split("=", 2);
            values.put(
                    URLDecoder.decode(parts[0], StandardCharsets.UTF_8),
                    parts.length > 1 ? URLDecoder.decode(parts[1], StandardCharsets.UTF_8) : "");
        }
        return values;
    }
}
