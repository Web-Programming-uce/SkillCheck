package ec.edu.uce.skillcheck.core.cache;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.springframework.cache.Cache;
import org.springframework.data.redis.RedisConnectionFailureException;

class LoggingCacheErrorHandlerTest {

    private final LoggingCacheErrorHandler handler = new LoggingCacheErrorHandler();
    private final Cache cache = mock(Cache.class);

    @Test
    void swallowsEveryCacheFailure() {
        when(cache.getName()).thenReturn(CatalogCaches.SEARCH);
        RedisConnectionFailureException failure = new RedisConnectionFailureException("Redis is down");

        assertThatCode(() -> handler.handleCacheGetError(failure, cache, "key")).doesNotThrowAnyException();
        assertThatCode(() -> handler.handleCachePutError(failure, cache, "key", "value")).doesNotThrowAnyException();
        assertThatCode(() -> handler.handleCacheEvictError(failure, cache, "key")).doesNotThrowAnyException();
        assertThatCode(() -> handler.handleCacheClearError(failure, cache)).doesNotThrowAnyException();
    }

    @Test
    void configurationExposesTheSwallowingHandler() {
        assertThat(new CatalogCacheConfiguration().errorHandler()).isInstanceOf(LoggingCacheErrorHandler.class);
    }
}
