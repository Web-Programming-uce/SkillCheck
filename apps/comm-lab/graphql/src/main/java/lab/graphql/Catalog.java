package lab.graphql;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.ConcurrentSkipListMap;
import org.springframework.graphql.data.method.annotation.*;
import org.springframework.stereotype.Controller;

@Controller
class Catalog {
    enum Language { ES, EN }
    record Challenge(String id, String title, Language language, int durationSeconds) {}
    record ChallengeDraftInput(String title, Language language, int durationSeconds) {}
    record ValidationError(String field, String message) {}

    private final ConcurrentSkipListMap<String, Challenge> items = new ConcurrentSkipListMap<>();

    Catalog() {
        items.put("1", new Challenge("1", "Presenta tu idea", Language.ES, 60));
        items.put("2", new Challenge("2", "Pitch your idea", Language.EN, 90));
    }

    @QueryMapping
    Challenge challenge(@Argument String id) {
        return items.get(id);
    }

    @QueryMapping
    List<Challenge> challenges(@Argument Language language) {
        return items.values().stream().filter(c -> language == null || c.language() == language).toList();
    }

    @MutationMapping
    Object createChallengeDraft(@Argument ChallengeDraftInput input) {
        if (input.durationSeconds() < 60 || input.durationSeconds() > 90) {
            return new ValidationError("durationSeconds", "Expected 60 to 90 seconds");
        }
        if (input.title().isBlank()) return new ValidationError("title", "Title is required");
        var draft = new Challenge(UUID.randomUUID().toString(), input.title(), input.language(), input.durationSeconds());
        items.put(draft.id(), draft);
        return draft;
    }
}
