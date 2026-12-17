package ec.edu.uce.skillcheck.core.observability;

import io.sentry.Hint;
import io.sentry.SentryEvent;
import io.sentry.SentryLevel;
import io.sentry.SentryOptions;
import io.sentry.protocol.SentryException;
import io.sentry.protocol.SentryStackFrame;
import io.sentry.protocol.SentryStackTrace;
import java.util.List;
import java.util.Set;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;

@Configuration(proxyBeanMethods = false)
class MonitoringConfiguration {
    private static final Set<String> ERROR_TYPES = Set.of("IllegalArgumentException", "IllegalStateException",
            "NullPointerException", "IOException", "TimeoutException", "SQLException");
    private static final Set<String> ENVIRONMENTS = Set.of("development", "test", "qa", "production");

    @Bean
    SentryOptions.BeforeSendCallback skillCheckBeforeSend(Environment settings) {
        String release = settings.getProperty("sentry.release", "");
        String target = settings.getProperty("skillcheck.environment", "development");
        String environment = ENVIRONMENTS.contains(target) ? target : "development";
        return (event, hint) -> sanitize(event, hint, release, environment);
    }

    static SentryEvent sanitize(SentryEvent source, Hint hint, String release, String environment) {
        hint.clearAttachments();
        hint.setScreenshot(null);
        hint.setViewHierarchy(null);
        hint.setThreadDump(null);
        hint.setTombstone(null);
        hint.setReplayRecording(null);

        var safe = new SentryEvent(source.getTimestamp());
        safe.setEventId(source.getEventId());
        safe.setPlatform("java");
        safe.setRelease(release);
        safe.setEnvironment(environment);
        safe.setLevel(SentryLevel.ERROR);
        List<SentryException> exceptions = source.getExceptions();
        safe.setExceptions(exceptions == null || exceptions.isEmpty()
                ? List.of(sanitizeException(new SentryException()))
                : exceptions.stream().limit(5).map(MonitoringConfiguration::sanitizeException).toList());
        return safe;
    }

    private static SentryException sanitizeException(SentryException source) {
        var safe = new SentryException();
        String type = source.getType();
        safe.setType(type != null && ERROR_TYPES.contains(type) ? type : "Exception");
        if (source.getStacktrace() != null && source.getStacktrace().getFrames() != null) {
            safe.setStacktrace(new SentryStackTrace(source.getStacktrace().getFrames().stream()
                    .filter(frame -> frame.getModule() != null && frame.getModule().startsWith("ec.edu.uce.skillcheck."))
                    .limit(16).map(frame -> {
                        var safeFrame = new SentryStackFrame();
                        safeFrame.setFilename("SkillCheck.java");
                        safeFrame.setLineno(frame.getLineno());
                        safeFrame.setInApp(true);
                        return safeFrame;
                    }).toList()));
        }
        return safe;
    }
}
