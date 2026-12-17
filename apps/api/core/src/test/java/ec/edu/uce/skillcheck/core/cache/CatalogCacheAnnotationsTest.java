package ec.edu.uce.skillcheck.core.cache;

import static org.assertj.core.api.Assertions.assertThat;

import ec.edu.uce.skillcheck.core.challenge.ChallengeRequest;
import ec.edu.uce.skillcheck.core.challenge.ChallengeService;
import java.lang.reflect.Method;
import org.junit.jupiter.api.Test;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;

/**
 * Guards the wiring requested by WP-143: cached reads and eviction on every admin mutation.
 */
class CatalogCacheAnnotationsTest {

    @Test
    void publicReadsAreCacheableWithTheCatalogKeyGenerator() throws Exception {
        assertCacheable(ChallengeService.class.getMethod("listChallenges"), CatalogCaches.CATALOG);
        assertCacheable(
                ChallengeService.class.getMethod(
                        "search",
                        String.class, String.class,
                        ec.edu.uce.skillcheck.core.challenge.Difficulty.class,
                        ec.edu.uce.skillcheck.core.challenge.Objective.class,
                        int.class, int.class, String.class),
                CatalogCaches.SEARCH);
        assertCacheable(ChallengeService.class.getMethod("get", String.class), CatalogCaches.DETAIL);
    }

    @Test
    void adminMutationsEvictEveryCatalogCache() throws Exception {
        assertEvictsAll(ChallengeService.class.getMethod("create", ChallengeRequest.class));
        assertEvictsAll(ChallengeService.class.getMethod("update", String.class, ChallengeRequest.class));
        assertEvictsAll(ChallengeService.class.getMethod("delete", String.class));
    }

    private static void assertCacheable(Method method, String cacheName) {
        Cacheable cacheable = method.getAnnotation(Cacheable.class);
        assertThat(cacheable).as("%s must be @Cacheable", method.getName()).isNotNull();
        assertThat(cacheable.cacheNames()).containsExactly(cacheName);
        assertThat(cacheable.keyGenerator()).isEqualTo("catalogCacheKeyGenerator");
    }

    private static void assertEvictsAll(Method method) {
        CacheEvict evict = method.getAnnotation(CacheEvict.class);
        assertThat(evict).as("%s must be @CacheEvict", method.getName()).isNotNull();
        assertThat(evict.allEntries()).isTrue();
        assertThat(evict.cacheNames()).containsExactlyInAnyOrder(
                CatalogCaches.CATALOG, CatalogCaches.SEARCH, CatalogCaches.DETAIL);
    }
}
