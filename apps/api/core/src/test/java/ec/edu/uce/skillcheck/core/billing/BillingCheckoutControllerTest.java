package ec.edu.uce.skillcheck.core.billing;

import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ec.edu.uce.skillcheck.core.error.BillingNotConfiguredException;
import ec.edu.uce.skillcheck.core.error.BillingProviderException;
import ec.edu.uce.skillcheck.core.error.GlobalExceptionHandler;
import ec.edu.uce.skillcheck.core.security.JwtDecoderConfig;
import ec.edu.uce.skillcheck.core.security.RestAccessDeniedHandler;
import ec.edu.uce.skillcheck.core.security.RestAuthenticationEntryPoint;
import ec.edu.uce.skillcheck.core.security.SecurityConfig;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(BillingCheckoutController.class)
@Import({
        SecurityConfig.class,
        JwtDecoderConfig.class,
        RestAuthenticationEntryPoint.class,
        RestAccessDeniedHandler.class,
        GlobalExceptionHandler.class
})
class BillingCheckoutControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private StripeCheckoutClient stripeCheckoutClient;

    @Test
    void authenticatedLearnerReceivesCheckoutUrlAndSessionId() throws Exception {
        given(stripeCheckoutClient.create("user-1"))
                .willReturn(new CheckoutSessionResponse(
                        "https://checkout.stripe.com/c/pay/cs_test_1", "cs_test_1"));

        mockMvc.perform(post("/api/v1/billing/checkout-session")
                        .with(jwt().jwt(token -> token.subject("user-1"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.checkoutUrl").value("https://checkout.stripe.com/c/pay/cs_test_1"))
                .andExpect(jsonPath("$.sessionId").value("cs_test_1"));

        verify(stripeCheckoutClient).create("user-1");
    }

    @Test
    void anonymousRequestRequiresAuthentication() throws Exception {
        mockMvc.perform(post("/api/v1/billing/checkout-session"))
                .andExpect(status().isUnauthorized());

        verify(stripeCheckoutClient, never()).create(org.mockito.ArgumentMatchers.anyString());
    }

    @Test
    void missingStripeConfigurationReturns503() throws Exception {
        given(stripeCheckoutClient.create("user-1")).willThrow(new BillingNotConfiguredException());

        mockMvc.perform(post("/api/v1/billing/checkout-session")
                        .with(jwt().jwt(token -> token.subject("user-1"))))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message").value("Billing checkout is not configured."));
    }

    @Test
    void providerFailureReturnsGeneric502() throws Exception {
        given(stripeCheckoutClient.create("user-1")).willThrow(new BillingProviderException("internal detail"));

        mockMvc.perform(post("/api/v1/billing/checkout-session")
                        .with(jwt().jwt(token -> token.subject("user-1"))))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.message").value("The billing provider is temporarily unavailable."));
    }
}
