package ec.edu.uce.skillcheck.core.attempt.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import ec.edu.uce.skillcheck.core.challenge.Challenge;
import ec.edu.uce.skillcheck.core.challenge.ChallengeRepository;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class ChallengeCatalogAdapterTest {

    @Test
    void exposesAnActiveChallengeLanguageAndHidesDeactivatedChallenges() {
        ChallengeRepository repository = mock(ChallengeRepository.class);
        ChallengeCatalogAdapter adapter = new ChallengeCatalogAdapter(repository);
        Challenge challenge = new Challenge("intro", "Introduction", "Practice", "ES", 60);
        when(repository.findById("intro")).thenReturn(Optional.of(challenge));

        assertThat(adapter.findActiveLanguage("intro")).contains("ES");
        challenge.deactivate();
        assertThat(adapter.findActiveLanguage("intro")).isEmpty();
    }
}
