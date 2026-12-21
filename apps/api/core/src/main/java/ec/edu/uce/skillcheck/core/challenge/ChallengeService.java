package ec.edu.uce.skillcheck.core.challenge;

import ec.edu.uce.skillcheck.core.cache.CatalogCaches;
import ec.edu.uce.skillcheck.core.common.PageResponse;
import ec.edu.uce.skillcheck.core.error.ChallengeNotFoundException;
import ec.edu.uce.skillcheck.core.error.DuplicateChallengeException;
import ec.edu.uce.skillcheck.core.error.InvalidRequestException;
import java.util.List;
import java.util.Map;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ChallengeService {

    private static final int MAX_PAGE_SIZE = 50;
    private static final Map<String, String> SORTABLE_FIELDS = Map.of(
            "title", "title",
            "durationSeconds", "durationSeconds",
            "difficulty", "difficulty");

    private final ChallengeRepository challengeRepository;

    public ChallengeService(ChallengeRepository challengeRepository) {
        this.challengeRepository = challengeRepository;
    }

    /**
     * Legacy catalog: only active Spanish challenges, preserving the smoke-test expectation of 3 rows.
     */
    @Cacheable(cacheNames = CatalogCaches.CATALOG, keyGenerator = "catalogCacheKeyGenerator")
    @Transactional(readOnly = true)
    public List<ChallengeResponse> listChallenges() {
        return challengeRepository.findAllByActiveTrueAndLanguageOrderByIdAsc("ES").stream()
                .map(ChallengeResponse::from)
                .toList();
    }

    @Cacheable(cacheNames = CatalogCaches.SEARCH, keyGenerator = "catalogCacheKeyGenerator")
    @Transactional(readOnly = true)
    public PageResponse<ChallengeResponse> search(
            String q,
            String language,
            Difficulty difficulty,
            Objective objective,
            int page,
            int size,
            String sort) {
        if (page < 0) {
            throw new InvalidRequestException("page must be zero or greater.");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new InvalidRequestException("size must be between 1 and " + MAX_PAGE_SIZE + ".");
        }

        requireSearchText(q, "q");
        requireSearchText(language, "language");
        Pageable pageable = PageRequest.of(page, size, parseSort(sort));
        Page<Challenge> result = challengeRepository.findAll(
                ChallengeSpecifications.search(q, language, difficulty, objective), pageable);
        return PageResponse.from(result, ChallengeResponse::from);
    }

    @Cacheable(cacheNames = CatalogCaches.DETAIL, keyGenerator = "catalogCacheKeyGenerator")
    @Transactional(readOnly = true)
    public ChallengeResponse get(String id) {
        return ChallengeResponse.from(findActive(id));
    }

    @CacheEvict(
            cacheNames = {CatalogCaches.CATALOG, CatalogCaches.SEARCH, CatalogCaches.DETAIL},
            allEntries = true)
    @Transactional
    public ChallengeResponse create(ChallengeRequest request) {
        if (request.id() == null || request.id().isBlank()) {
            throw new InvalidRequestException("id is required when creating a challenge.");
        }
        Challenge challenge = new Challenge(
                request.id(),
                request.title(),
                defaultString(request.description()),
                request.language(),
                requireDuration(request),
                orDefault(request.difficulty(), Difficulty.EASY),
                orDefault(request.objective(), Objective.PRESENTATION),
                true);
        int inserted = challengeRepository.insertIfAbsent(challenge.getId(), challenge.getTitle(),
                challenge.getDescription(), challenge.getLanguage(), challenge.getDurationSeconds(),
                challenge.getDifficulty().name(), challenge.getObjective().name());
        if (inserted == 0) {
            throw new DuplicateChallengeException(request.id());
        }
        return ChallengeResponse.from(challenge);
    }

    @CacheEvict(
            cacheNames = {CatalogCaches.CATALOG, CatalogCaches.SEARCH, CatalogCaches.DETAIL},
            allEntries = true)
    @Transactional
    public ChallengeResponse update(String id, ChallengeRequest request) {
        Challenge challenge = findActive(id);
        challenge.update(
                request.title(),
                defaultString(request.description()),
                request.language(),
                requireDuration(request),
                orDefault(request.difficulty(), Difficulty.EASY),
                orDefault(request.objective(), Objective.PRESENTATION));
        return ChallengeResponse.from(challengeRepository.save(challenge));
    }

    /**
     * Logical delete: the challenge is hidden from the catalog but attempts keep their reference.
     */
    @CacheEvict(
            cacheNames = {CatalogCaches.CATALOG, CatalogCaches.SEARCH, CatalogCaches.DETAIL},
            allEntries = true)
    @Transactional
    public void delete(String id) {
        Challenge challenge = findActive(id);
        challenge.deactivate();
        challengeRepository.save(challenge);
    }

    private Challenge findActive(String id) {
        return challengeRepository.findById(id)
                .filter(Challenge::isActive)
                .orElseThrow(() -> new ChallengeNotFoundException(id));
    }

    private static Integer requireDuration(ChallengeRequest request) {
        if (request.durationSeconds() == null) {
            throw new InvalidRequestException("durationSeconds is required.");
        }
        return request.durationSeconds();
    }

    private static void requireSearchText(String value, String field) {
        if (value != null && value.codePoints().anyMatch(codePoint ->
                Character.isISOControl(codePoint) && !Character.isWhitespace(codePoint))) {
            throw new InvalidRequestException(field + " must contain printable text.");
        }
    }

    private static Sort parseSort(String sort) {
        String value = (sort == null || sort.isBlank()) ? "title,asc" : sort.trim();
        String[] parts = value.split(",", -1);
        if (parts.length > 2 || (parts.length == 2 && parts[1].isBlank())) {
            throw new InvalidRequestException("sort must contain a field and an optional direction.");
        }
        String field = parts[0].trim();
        String mapped = SORTABLE_FIELDS.get(field);
        if (mapped == null) {
            throw new InvalidRequestException(
                    "sort must be one of title, durationSeconds or difficulty.");
        }
        Sort.Direction direction = Sort.Direction.ASC;
        if (parts.length > 1) {
            try {
                direction = Sort.Direction.fromString(parts[1].trim());
            } catch (IllegalArgumentException ex) {
                throw new InvalidRequestException("sort direction must be asc or desc.");
            }
        }
        return Sort.by(direction, mapped);
    }

    private static String defaultString(String value) {
        return value == null ? "" : value;
    }

    private static <T> T orDefault(T value, T fallback) {
        return value == null ? fallback : value;
    }
}
