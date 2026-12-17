package ec.edu.uce.skillcheck.core.cache;

import com.fasterxml.jackson.databind.JavaType;
import com.fasterxml.jackson.databind.ObjectMapper;
import ec.edu.uce.skillcheck.core.challenge.ChallengeResponse;
import ec.edu.uce.skillcheck.core.common.PageResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.CachingConfigurer;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.interceptor.CacheErrorHandler;
import org.springframework.cache.interceptor.KeyGenerator;
import org.springframework.cache.support.NoOpCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.serializer.Jackson2JsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext;
import org.springframework.data.redis.serializer.RedisSerializer;
import org.springframework.data.redis.serializer.StringRedisSerializer;

/**
 * Redis-backed catalog cache.
 *
 * <p>The cache is enabled by the datastores overlay ({@code CATALOG_CACHE_ENABLED=true}); other
 * environments use a no-op manager so a missing Redis never produces connection attempts. The
 * cache advisor runs outside the transaction advisor ({@code LOWEST_PRECEDENCE - 1}), so a cache
 * hit does not open a database transaction and an eviction happens after the write commits.</p>
 *
 * <p>Each cache has a typed JSON serializer instead of polymorphic typing, so a cached value can
 * only deserialize back to the catalog records declared here. Errors never fail the request:
 * {@link LoggingCacheErrorHandler} logs and swallows them.</p>
 */
@Configuration
@EnableCaching(order = Ordered.LOWEST_PRECEDENCE - 1)
public class CatalogCacheConfiguration implements CachingConfigurer {

    @Bean
    @ConditionalOnProperty(name = "skillcheck.cache.enabled", havingValue = "true")
    public CacheManager cacheManager(
            RedisConnectionFactory connectionFactory,
            @Value("${skillcheck.cache.ttl:5m}") Duration ttl) {
        ObjectMapper mapper = cacheObjectMapper();
        Map<String, RedisCacheConfiguration> configurations = Map.of(
                CatalogCaches.CATALOG, cacheConfiguration(ttl, catalogSerializer(mapper)),
                CatalogCaches.SEARCH, cacheConfiguration(ttl, searchSerializer(mapper)),
                CatalogCaches.DETAIL, cacheConfiguration(ttl, detailSerializer(mapper)));
        RedisCacheConfiguration defaults = cacheConfiguration(ttl, detailSerializer(mapper));
        return RedisCacheManager.builder(connectionFactory)
                .cacheDefaults(defaults)
                .withInitialCacheConfigurations(configurations)
                .build();
    }

    @Bean
    @ConditionalOnProperty(name = "skillcheck.cache.enabled", havingValue = "false", matchIfMissing = true)
    public CacheManager noOpCacheManager() {
        return new NoOpCacheManager();
    }

    @Bean("catalogCacheKeyGenerator")
    public KeyGenerator catalogCacheKeyGenerator() {
        return new CatalogCacheKeyGenerator();
    }

    @Override
    public CacheErrorHandler errorHandler() {
        return new LoggingCacheErrorHandler();
    }

    static ObjectMapper cacheObjectMapper() {
        return new ObjectMapper();
    }

    static Jackson2JsonRedisSerializer<List<ChallengeResponse>> catalogSerializer(ObjectMapper mapper) {
        JavaType type = mapper.getTypeFactory().constructCollectionType(List.class, ChallengeResponse.class);
        return new Jackson2JsonRedisSerializer<>(mapper, type);
    }

    static Jackson2JsonRedisSerializer<PageResponse<ChallengeResponse>> searchSerializer(ObjectMapper mapper) {
        JavaType type = mapper.getTypeFactory()
                .constructParametricType(PageResponse.class, ChallengeResponse.class);
        return new Jackson2JsonRedisSerializer<>(mapper, type);
    }

    static Jackson2JsonRedisSerializer<ChallengeResponse> detailSerializer(ObjectMapper mapper) {
        return new Jackson2JsonRedisSerializer<>(mapper, ChallengeResponse.class);
    }

    static <T> RedisCacheConfiguration cacheConfiguration(Duration ttl, RedisSerializer<T> valueSerializer) {
        return RedisCacheConfiguration.defaultCacheConfig()
                .entryTtl(ttl)
                .disableCachingNullValues()
                .serializeKeysWith(RedisSerializationContext.SerializationPair.fromSerializer(new StringRedisSerializer()))
                .serializeValuesWith(RedisSerializationContext.SerializationPair.fromSerializer(valueSerializer));
    }
}
