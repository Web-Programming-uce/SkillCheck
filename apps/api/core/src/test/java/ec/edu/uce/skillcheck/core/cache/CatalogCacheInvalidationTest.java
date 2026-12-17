package ec.edu.uce.skillcheck.core.cache;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import ec.edu.uce.skillcheck.core.challenge.Challenge;
import ec.edu.uce.skillcheck.core.challenge.ChallengeRepository;
import ec.edu.uce.skillcheck.core.challenge.ChallengeRequest;
import ec.edu.uce.skillcheck.core.challenge.ChallengeResponse;
import ec.edu.uce.skillcheck.core.challenge.ChallengeService;
import ec.edu.uce.skillcheck.core.challenge.Difficulty;
import ec.edu.uce.skillcheck.core.challenge.Objective;
import ec.edu.uce.skillcheck.core.common.PageResponse;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.CachingConfigurer;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.concurrent.ConcurrentMapCacheManager;
import org.springframework.cache.interceptor.CacheErrorHandler;
import org.springframework.cache.interceptor.KeyGenerator;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

/**
 * Proves the real caching proxy: repeated reads are served from the cache, different parameters
 * and roles are separate entries, and every admin mutation evicts the catalog caches.
 */
class CatalogCacheInvalidationTest {

    @Configuration(proxyBeanMethods = false)
    @EnableCaching(order = Ordered.LOWEST_PRECEDENCE - 1)
    static class CachingConfiguration implements CachingConfigurer {

        @Bean
        ChallengeRepository challengeRepository() {
            return mock(ChallengeRepository.class);
        }

        @Bean
        ChallengeService challengeService(ChallengeRepository repository) {
            return new ChallengeService(repository);
        }

        @Bean
        @Override
        public CacheManager cacheManager() {
            return new ConcurrentMapCacheManager(
                    CatalogCaches.CATALOG, CatalogCaches.SEARCH, CatalogCaches.DETAIL);
        }

        @Bean("catalogCacheKeyGenerator")
        KeyGenerator catalogCacheKeyGenerator() {
            return new CatalogCacheKeyGenerator();
        }

        @Override
        public CacheErrorHandler errorHandler() {
            return new LoggingCacheErrorHandler();
        }
    }

    private AnnotationConfigApplicationContext context;
    private ChallengeRepository repository;
    private ChallengeService service;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();
        context = new AnnotationConfigApplicationContext(CachingConfiguration.class);
        repository = context.getBean(ChallengeRepository.class);
        service = context.getBean(ChallengeService.class);

        Challenge existing = new Challenge("intro", "Title", "Description", "ES", 60);
        when(repository.findAllByActiveTrueAndLanguageOrderByIdAsc("ES")).thenReturn(List.of(existing));
        when(repository.findById("intro")).thenReturn(Optional.of(existing));
        when(repository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(existing)));
        when(repository.save(any(Challenge.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(repository.insertIfAbsent(
                "new-challenge", "New", "", "EN", 75, "EASY", "PRESENTATION"))
                .thenReturn(1);
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
        context.close();
    }

    private void authenticate(String... authorities) {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                "user-1", null, java.util.Arrays.stream(authorities).map(SimpleGrantedAuthority::new).toList()));
    }

    private PageResponse<ChallengeResponse> search(String q) {
        return service.search(q, "ES", Difficulty.EASY, Objective.PRESENTATION, 0, 10, "title,asc");
    }

    @Test
    void repeatedReadsAreServedFromTheCache() {
        assertThat(service.listChallenges()).hasSize(1);
        assertThat(search(null)).isNotNull();
        assertThat(service.get("intro").id()).isEqualTo("intro");
        clearInvocations(repository);

        assertThat(service.listChallenges()).hasSize(1);
        assertThat(search(null)).isNotNull();
        assertThat(service.get("intro").id()).isEqualTo("intro");

        verifyNoInteractions(repository);
    }

    @Test
    void differentSearchParametersDoNotShareAnEntry() {
        search("intro");
        clearInvocations(repository);

        search("intro");
        verify(repository, never()).findAll(any(Specification.class), any(Pageable.class));

        search("proyecto");
        verify(repository, times(1)).findAll(any(Specification.class), any(Pageable.class));
    }

    @Test
    void adminAndPublicAudiencesNeverShareAnEntry() {
        authenticate("ROLE_USER");
        service.get("intro");
        clearInvocations(repository);

        service.get("intro");
        verify(repository, never()).findById("intro");

        authenticate("ROLE_USER", "ROLE_ADMIN");
        service.get("intro");
        verify(repository, times(1)).findById("intro");

        clearInvocations(repository);
        service.get("intro");
        verify(repository, never()).findById("intro");

        authenticate("ROLE_USER");
        service.get("intro");
        verify(repository, never()).findById("intro");
    }

    @Test
    void adminUpdateEvictsEveryCatalogCache() {
        service.listChallenges();
        search(null);
        service.get("intro");
        clearInvocations(repository);

        service.update("intro", new ChallengeRequest(
                "intro", "Updated", "Description", "ES", 60, Difficulty.EASY, Objective.PRESENTATION));
        clearInvocations(repository);

        service.listChallenges();
        search(null);
        service.get("intro");
        verify(repository, times(1)).findAllByActiveTrueAndLanguageOrderByIdAsc("ES");
        verify(repository, times(1)).findAll(any(Specification.class), any(Pageable.class));
        verify(repository, times(1)).findById("intro");
    }

    @Test
    void adminCreateEvictsTheCatalogCache() {
        service.listChallenges();
        clearInvocations(repository);

        service.create(new ChallengeRequest(
                "new-challenge", "New", null, "EN", 75, Difficulty.EASY, Objective.PRESENTATION));
        clearInvocations(repository);

        service.listChallenges();
        verify(repository, times(1)).findAllByActiveTrueAndLanguageOrderByIdAsc("ES");
    }

    @Test
    void adminDeleteEvictsTheCatalogCache() {
        service.listChallenges();
        clearInvocations(repository);

        service.delete("intro");
        clearInvocations(repository);

        service.listChallenges();
        verify(repository, times(1)).findAllByActiveTrueAndLanguageOrderByIdAsc("ES");
    }
}
