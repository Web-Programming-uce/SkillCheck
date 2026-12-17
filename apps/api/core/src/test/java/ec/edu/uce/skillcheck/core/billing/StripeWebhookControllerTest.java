package ec.edu.uce.skillcheck.core.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ec.edu.uce.skillcheck.core.error.GlobalExceptionHandler;
import ec.edu.uce.skillcheck.core.error.InvalidWebhookSignatureException;
import ec.edu.uce.skillcheck.core.error.WebhookNotConfiguredException;
import ec.edu.uce.skillcheck.core.security.JwtDecoderConfig;
import ec.edu.uce.skillcheck.core.security.RestAccessDeniedHandler;
import ec.edu.uce.skillcheck.core.security.RestAuthenticationEntryPoint;
import ec.edu.uce.skillcheck.core.security.SecurityConfig;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(StripeWebhookController.class)
@Import({
        SecurityConfig.class,
        JwtDecoderConfig.class,
        RestAuthenticationEntryPoint.class,
        RestAccessDeniedHandler.class,
        GlobalExceptionHandler.class
})
@TestPropertySource(properties = "skillcheck.billing.stripe.webhook-secret=whsec_test")
class StripeWebhookControllerTest {

    private static final String SIGNATURE = "t=1700000000,v1=ff";
    private static final String BODY = """
            {
              "id": "evt_1",
              "object": "event",
              "type": "checkout.session.completed",
              "livemode": false,
              "data": {
                "object": {
                  "id": "cs_test_1",
                  "mode": "payment",
                  "status": "complete",
                  "payment_status": "paid",
                  "object": "checkout.session",
                  "client_reference_id": "user-1",
                  "metadata": {"userId": "user-1"}
                }
              }
            }
            """;

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private WebhookSignatureVerifier verifier;

    @MockitoBean
    private BillingService billingService;

    @Test
    void validStripeEventIsProcessedWithTheStripeSecretAndHeader() throws Exception {
        given(billingService.process(any(BillingEvent.class))).willReturn("processed");

        mockMvc.perform(post("/api/v1/webhooks/stripe")
                        .header("Stripe-Signature", SIGNATURE)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(BODY))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("processed"));

        verify(verifier).verify(eq("whsec_test"), any(), eq(SIGNATURE));
        ArgumentCaptor<BillingEvent> event = ArgumentCaptor.forClass(BillingEvent.class);
        verify(billingService).process(event.capture());
        assertThat(event.getValue().id()).isEqualTo("evt_1");
        assertThat(event.getValue().type()).isEqualTo("checkout.session.completed");
        assertThat(event.getValue().livemode()).isFalse();
        assertThat(event.getValue().data().userId()).isEqualTo("user-1");
    }

    @Test
    void duplicateEventReturnsDuplicate() throws Exception {
        given(billingService.process(any(BillingEvent.class))).willReturn("duplicate");

        mockMvc.perform(post("/api/v1/webhooks/stripe")
                        .header("Stripe-Signature", SIGNATURE)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(BODY))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("duplicate"));
    }

    @Test
    void tamperedSignatureReturnsGeneric400() throws Exception {
        doThrow(new InvalidWebhookSignatureException())
                .when(verifier).verify(anyString(), any(), anyString());

        mockMvc.perform(post("/api/v1/webhooks/stripe")
                        .header("Stripe-Signature", "t=1700000000,v1=bad")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(BODY))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The webhook signature is not valid."));

        verify(billingService, never()).process(any());
    }

    @Test
    void livemodeIsRejectedBeforeBilling() throws Exception {
        mockMvc.perform(post("/api/v1/webhooks/stripe")
                        .header("Stripe-Signature", SIGNATURE)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(BODY.replace("\"livemode\": false", "\"livemode\": true")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        verify(billingService, never()).process(any());
    }

    @Test
    void unpaidCheckoutDoesNotReachBilling() throws Exception {
        mockMvc.perform(post("/api/v1/webhooks/stripe")
                        .header("Stripe-Signature", SIGNATURE)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(BODY.replace("\"paid\"", "\"unpaid\"")))
                .andExpect(status().isBadRequest());
        verify(billingService, never()).process(any());
    }

    @Test
    void missingStripeSecretReturns503() throws Exception {
        doThrow(new WebhookNotConfiguredException())
                .when(verifier).verify(anyString(), any(), anyString());

        mockMvc.perform(post("/api/v1/webhooks/stripe")
                        .header("Stripe-Signature", SIGNATURE)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(BODY))
                .andExpect(status().isServiceUnavailable());
    }

    @Test
    void malformedJsonReturns400() throws Exception {
        mockMvc.perform(post("/api/v1/webhooks/stripe")
                        .header("Stripe-Signature", SIGNATURE)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{not-json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The webhook payload is not valid."));

        verify(billingService, never()).process(any());
    }

    @Test
    void missingBodyReturns400() throws Exception {
        mockMvc.perform(post("/api/v1/webhooks/stripe")
                        .header("Stripe-Signature", SIGNATURE)
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The webhook payload is not valid."));

        verify(billingService, never()).process(any());
    }
}
