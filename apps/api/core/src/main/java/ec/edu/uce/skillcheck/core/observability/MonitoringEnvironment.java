package ec.edu.uce.skillcheck.core.observability;

import static java.util.Map.entry;

import io.sentry.SentryOptions;
import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

public final class MonitoringEnvironment implements EnvironmentPostProcessor, Ordered {
    private static final Pattern DSN = Pattern.compile(
            "https://[a-f0-9]{32}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z]{2,63}(?::[1-9][0-9]{0,4})?/[1-9][0-9]*");
    private static final Pattern SHA = Pattern.compile("[a-f0-9]{40}");

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String dsn = environment.getProperty("SENTRY_DSN", "");
        String release = environment.getProperty("SKILLCHECK_BUILD_SHA", "");
        boolean enabled = isValidDsn(dsn) && SHA.matcher(release).matches();
        environment.getPropertySources().addFirst(new MapPropertySource("skillcheckMonitoring", Map.ofEntries(
                entry("sentry.dsn", enabled ? dsn : ""),
                entry("sentry.enabled", enabled),
                entry("sentry.release", enabled ? release : ""),
                entry("sentry.send-default-pii", false),
                entry("sentry.max-request-body-size", SentryOptions.RequestSize.NONE),
                entry("sentry.send-client-reports", false),
                entry("sentry.enable-auto-session-tracking", false),
                // The SDK treats a numeric zero as enabled tracing with a zero sampling rate.
                entry("sentry.traces-sample-rate", ""),
                entry("sentry.trace-propagation-targets", List.of()),
                entry("sentry.logs.enabled", false),
                entry("sentry.metrics.enabled", false))));
    }

    private static boolean isValidDsn(String value) {
        if (!DSN.matcher(value).matches()) return false;
        URI uri = URI.create(value);
        return uri.getHost() != null && uri.getPort() <= 65535;
    }

    @Override
    public int getOrder() {
        return Ordered.LOWEST_PRECEDENCE;
    }
}
