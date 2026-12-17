package ec.edu.uce.skillcheck.core.cache;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.Cache;
import org.springframework.cache.interceptor.CacheErrorHandler;

/**
 * Swallows cache failures so the catalog stays available when Redis is down.
 *
 * <p>A cache miss or a broken connection must not turn a readable PostgreSQL query into an error.
 * The failure is logged once per operation with the cache name and exception type only; keys and
 * values are never written to the log. Staleness is bounded by the cache TTL because an eviction
 * that failed while Redis was unavailable cannot remove entries immediately.</p>
 */
public class LoggingCacheErrorHandler implements CacheErrorHandler {

    private static final Logger log = LoggerFactory.getLogger(LoggingCacheErrorHandler.class);

    @Override
    public void handleCacheGetError(RuntimeException exception, Cache cache, Object key) {
        logFailure("GET", cache, exception);
    }

    @Override
    public void handleCachePutError(RuntimeException exception, Cache cache, Object key, Object value) {
        logFailure("PUT", cache, exception);
    }

    @Override
    public void handleCacheEvictError(RuntimeException exception, Cache cache, Object key) {
        logFailure("EVICT", cache, exception);
    }

    @Override
    public void handleCacheClearError(RuntimeException exception, Cache cache) {
        logFailure("CLEAR", cache, exception);
    }

    private static void logFailure(String operation, Cache cache, RuntimeException exception) {
        log.warn("Catalog cache {} failed for {} ({}); serving the request without cache.",
                operation, cache.getName(), exception.getClass().getSimpleName());
    }
}
