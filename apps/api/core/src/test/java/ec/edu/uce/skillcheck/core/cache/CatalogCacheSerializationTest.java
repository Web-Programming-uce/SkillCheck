package ec.edu.uce.skillcheck.core.cache;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import ec.edu.uce.skillcheck.core.challenge.ChallengeResponse;
import ec.edu.uce.skillcheck.core.challenge.Difficulty;
import ec.edu.uce.skillcheck.core.challenge.Objective;
import ec.edu.uce.skillcheck.core.common.PageResponse;
import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.serializer.RedisSerializer;

class CatalogCacheSerializationTest {

    private static final Duration TTL = Duration.ofMinutes(5);
    private static final ObjectMapper MAPPER = CatalogCacheConfiguration.cacheObjectMapper();

    private static final List<ChallengeResponse> CATALOG = List.of(
            new ChallengeResponse("intro", "Introduce yourself", "Description", "ES", 60,
                    Difficulty.EASY, Objective.PRESENTATION, true),
            new ChallengeResponse("project", "Present a project", "Description", "ES", 90,
                    Difficulty.MEDIUM, Objective.PRESENTATION, true));

    private static final PageResponse<ChallengeResponse> PAGE =
            new PageResponse<>(CATALOG, 0, 10, 2, 1);

    private static <T> T roundTrip(RedisSerializer<T> serializer, T value) {
        return serializer.deserialize(serializer.serialize(value));
    }

    @Test
    void roundTripsTheCatalogListWithConcreteElementTypes() {
        Object restored = roundTrip(CatalogCacheConfiguration.catalogSerializer(MAPPER), CATALOG);

        assertThat(restored).isEqualTo(CATALOG);
        assertThat(restored).isInstanceOf(List.class);
        assertThat(((List<?>) restored).get(0)).isInstanceOf(ChallengeResponse.class);
        assertThat(((List<?>) restored).get(0)).isEqualTo(CATALOG.get(0));
    }

    @Test
    void roundTripsTheSearchPageEnvelope() {
        PageResponse<ChallengeResponse> restored =
                roundTrip(CatalogCacheConfiguration.searchSerializer(MAPPER), PAGE);

        assertThat(restored).isEqualTo(PAGE);
        assertThat(restored.content()).hasSize(2);
        assertThat(restored.content().get(0)).isInstanceOf(ChallengeResponse.class);
    }

    @Test
    void roundTripsAChallengeDetail() {
        ChallengeResponse restored =
                roundTrip(CatalogCacheConfiguration.detailSerializer(MAPPER), CATALOG.get(0));

        assertThat(restored).isEqualTo(CATALOG.get(0));
        assertThat(restored.difficulty()).isEqualTo(Difficulty.EASY);
        assertThat(restored.objective()).isEqualTo(Objective.PRESENTATION);
    }

    @Test
    void configuresTheTtlAndRejectsNullValues() {
        RedisCacheConfiguration configuration = CatalogCacheConfiguration.cacheConfiguration(
                TTL, CatalogCacheConfiguration.detailSerializer(MAPPER));

        assertThat(configuration.getTtlFunction().getTimeToLive("any", "value")).isEqualTo(TTL);
        assertThat(configuration.getAllowCacheNullValues()).isFalse();
    }
}
