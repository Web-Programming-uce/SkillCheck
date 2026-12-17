package ec.edu.uce.skillcheck.core.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
import ec.edu.uce.skillcheck.core.error.InvalidWebhookException;
import org.junit.jupiter.api.Test;

class StripeEventTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void resolvesTheLearnerFromMatchingIdentifiers() throws Exception {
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
                      "mode": "payment",
                      "status": "complete",
                      "payment_status": "paid",
                      "client_reference_id": "metadata-user",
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
                      "mode": "payment",
                      "status": "complete",
                      "payment_status": "paid",
                      "client_reference_id": "user-from-reference",
                      "metadata": {}
                    }
                  }
                }
                """, StripeEvent.class);

        assertThat(event.toBillingEvent().data().userId()).isEqualTo("user-from-reference");
    }

    @Test
    void rejectsIncompleteCheckout() throws Exception {
        StripeEvent event = objectMapper.readValue("""
                {
                  "id": "evt_3",
                  "type": "checkout.session.completed",
                  "livemode": false,
                  "data": {"object": {"id": "cs_test_3"}}
                }
                """, StripeEvent.class);

        assertThatThrownBy(event::toBillingEvent).isInstanceOf(InvalidWebhookException.class);
    }

    @Test
    void rejectsLivemode() throws Exception {
        StripeEvent event = objectMapper.readValue("""
                {
                  "id": "evt_live",
                  "type": "checkout.session.completed",
                  "livemode": true,
                  "data": {"object": {"metadata": {"userId": "user-1"}}}
                }
                """, StripeEvent.class);

        assertThatThrownBy(event::toBillingEvent).isInstanceOf(InvalidWebhookException.class);
    }

    @Test
    void rejectsConflictingLearnerIdentifiers() throws Exception {
        StripeEvent event = objectMapper.readValue("""
                {"id":"evt_1","type":"checkout.session.completed","livemode":false,
                 "data":{"object":{"id":"cs_test_1","mode":"payment","status":"complete",
                                   "payment_status":"paid","client_reference_id":"other-user",
                                   "metadata":{"userId":"user-1"}}}}
                """, StripeEvent.class);

        assertThatThrownBy(event::toBillingEvent).isInstanceOf(InvalidWebhookException.class);
    }

    @Test
    void toleratesEventsWithoutDataForOtherTypes() throws Exception {
        StripeEvent event = objectMapper.readValue("""
                {"id": "evt_4", "type": "invoice.paid", "livemode": false}
                """, StripeEvent.class);

        assertThat(event.toBillingEvent().data()).isNull();
    }
}
