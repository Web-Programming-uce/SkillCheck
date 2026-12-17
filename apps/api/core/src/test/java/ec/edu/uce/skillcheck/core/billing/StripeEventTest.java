package ec.edu.uce.skillcheck.core.billing;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

class StripeEventTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void resolvesTheLearnerFromMetadataFirst() throws Exception {
        StripeEvent event = objectMapper.readValue("""
                {
                  "id": "evt_1",
                  "object": "event",
                  "type": "checkout.session.completed",
                  "livemode": false,
                  "data": {
                    "object": {
                      "id": "cs_test_1",
                      "object": "checkout.session",
                      "client_reference_id": "fallback-user",
                      "metadata": {"userId": "metadata-user"}
                    }
                  }
                }
                """, StripeEvent.class);

        BillingEvent billing = event.toBillingEvent();

        assertThat(billing.id()).isEqualTo("evt_1");
        assertThat(billing.type()).isEqualTo("checkout.session.completed");
        assertThat(billing.livemode()).isFalse();
        assertThat(billing.data().userId()).isEqualTo("metadata-user");
    }

    @Test
    void fallsBackToClientReferenceIdWhenMetadataIsMissing() throws Exception {
        StripeEvent event = objectMapper.readValue("""
                {
                  "id": "evt_2",
                  "type": "checkout.session.completed",
                  "livemode": false,
                  "data": {
                    "object": {
                      "id": "cs_test_2",
                      "client_reference_id": "user-from-reference",
                      "metadata": {}
                    }
                  }
                }
                """, StripeEvent.class);

        assertThat(event.toBillingEvent().data().userId()).isEqualTo("user-from-reference");
    }

    @Test
    void omitsThePayloadWhenNoLearnerIdentifierIsPresent() throws Exception {
        StripeEvent event = objectMapper.readValue("""
                {
                  "id": "evt_3",
                  "type": "checkout.session.completed",
                  "livemode": false,
                  "data": {"object": {"id": "cs_test_3"}}
                }
                """, StripeEvent.class);

        BillingEvent billing = event.toBillingEvent();

        assertThat(billing.data()).isNull();
    }

    @Test
    void keepsLivemodeForTheServiceRejection() throws Exception {
        StripeEvent event = objectMapper.readValue("""
                {
                  "id": "evt_live",
                  "type": "checkout.session.completed",
                  "livemode": true,
                  "data": {"object": {"metadata": {"userId": "user-1"}}}
                }
                """, StripeEvent.class);

        assertThat(event.toBillingEvent().livemode()).isTrue();
    }

    @Test
    void toleratesEventsWithoutDataForOtherTypes() throws Exception {
        StripeEvent event = objectMapper.readValue("""
                {"id": "evt_4", "type": "invoice.paid", "livemode": false}
                """, StripeEvent.class);

        assertThat(event.toBillingEvent().data()).isNull();
    }
}
