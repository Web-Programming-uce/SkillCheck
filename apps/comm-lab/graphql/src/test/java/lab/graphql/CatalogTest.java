package lab.graphql;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.graphql.tester.AutoConfigureHttpGraphQlTester;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.graphql.test.tester.HttpGraphQlTester;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureHttpGraphQlTester
class CatalogTest {
    @Autowired HttpGraphQlTester api;

    @Test void lookup() {
        api.document("{ challenge(id: 1) { title } challenges(language: EN) { language } }")
            .execute().path("challenge.title").entity(String.class).isEqualTo("Presenta tu idea")
            .path("challenges[*].language").entityList(String.class).containsExactly("EN");
    }

    @Test void boundaries() {
        for (int seconds : new int[]{59, 60, 90, 91}) {
            api.document("""
                mutation { createChallengeDraft(input: {title:"Demo",language:ES,durationSeconds:%d}) {
                  __typename ... on ValidationError { field }
                } }
                """.formatted(seconds)).execute().path("createChallengeDraft.__typename")
                .entity(String.class).isEqualTo(seconds < 60 || seconds > 90 ? "ValidationError" : "Challenge");
        }
    }
}
