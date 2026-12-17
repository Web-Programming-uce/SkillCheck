package ec.edu.uce.skillcheck.core.cache;

import static org.assertj.core.api.Assertions.assertThat;

import ec.edu.uce.skillcheck.core.challenge.ChallengeService;
import ec.edu.uce.skillcheck.core.challenge.Difficulty;
import ec.edu.uce.skillcheck.core.challenge.Objective;
import java.lang.reflect.Method;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

class CatalogCacheKeyGeneratorTest {

    private final CatalogCacheKeyGenerator generator = new CatalogCacheKeyGenerator();

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    private static Method method(String name, Class<?>... parameterTypes) throws NoSuchMethodException {
        return ChallengeService.class.getMethod(name, parameterTypes);
    }

    private static void authenticate(String... authorities) {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                "user-1",
                null,
                List.of(authorities).stream().map(SimpleGrantedAuthority::new).toList()));
    }

    @Test
    void adminAndPublicKeysNeverCollide() throws Exception {
        Method list = method("listChallenges");

        Object anonymous = generator.generate(this, list);
        authenticate("ROLE_USER");
        Object user = generator.generate(this, list);
        authenticate("ROLE_USER", "ROLE_ADMIN");
        Object admin = generator.generate(this, list);

        assertThat(anonymous).isEqualTo(user);
        assertThat(admin).isNotEqualTo(anonymous);
    }

    @Test
    void everySearchParameterParticipatesInTheKey() throws Exception {
        Method search = method(
                "search",
                String.class,
                String.class,
                Difficulty.class,
                Objective.class,
                int.class,
                int.class,
                String.class);
        Object base = generator.generate(
                this, search, "talk", "ES", Difficulty.EASY, Objective.PRESENTATION, 0, 10, "title,asc");

        assertThat(generator.generate(
                this, search, "talk", "ES", Difficulty.EASY, Objective.PRESENTATION, 0, 10, "title,asc"))
                .isEqualTo(base);
        assertThat(generator.generate(
                this, search, "other", "ES", Difficulty.EASY, Objective.PRESENTATION, 0, 10, "title,asc"))
                .isNotEqualTo(base);
        assertThat(generator.generate(
                this, search, "talk", "EN", Difficulty.EASY, Objective.PRESENTATION, 0, 10, "title,asc"))
                .isNotEqualTo(base);
        assertThat(generator.generate(
                this, search, "talk", "ES", Difficulty.HARD, Objective.PRESENTATION, 0, 10, "title,asc"))
                .isNotEqualTo(base);
        assertThat(generator.generate(
                this, search, "talk", "ES", Difficulty.EASY, Objective.GROUP, 0, 10, "title,asc"))
                .isNotEqualTo(base);
        assertThat(generator.generate(
                this, search, "talk", "ES", Difficulty.EASY, Objective.PRESENTATION, 1, 10, "title,asc"))
                .isNotEqualTo(base);
        assertThat(generator.generate(
                this, search, "talk", "ES", Difficulty.EASY, Objective.PRESENTATION, 0, 20, "title,asc"))
                .isNotEqualTo(base);
        assertThat(generator.generate(
                this, search, "talk", "ES", Difficulty.EASY, Objective.PRESENTATION, 0, 10, "title,desc"))
                .isNotEqualTo(base);
    }

    @Test
    void differentMethodsAndIdentifiersDoNotShareKeys() throws Exception {
        Object list = generator.generate(this, method("listChallenges"));
        Object detailA = generator.generate(this, method("get", String.class), "intro");
        Object detailB = generator.generate(this, method("get", String.class), "project");

        assertThat(detailA).isNotEqualTo(detailB).isNotEqualTo(list);
    }

    @Test
    void roleSegmentIsTheSameForAdminRegardlessOfOtherParameters() throws Exception {
        authenticate("ROLE_ADMIN");
        Method get = method("get", String.class);

        assertThat(CatalogCacheKeyGenerator.currentRole()).isEqualTo(CatalogCacheKeyGenerator.ADMIN_ROLE);
        assertThat(generator.generate(this, get, "intro")).isNotNull();

        SecurityContextHolder.clearContext();
        assertThat(CatalogCacheKeyGenerator.currentRole()).isEqualTo(CatalogCacheKeyGenerator.PUBLIC_ROLE);
    }
}
