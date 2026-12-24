package ec.edu.uce.skillcheck.gateway;

import java.util.concurrent.atomic.AtomicBoolean;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.cloud.gateway.filter.GatewayFilter;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.factory.RequestRateLimiterGatewayFilterFactory;
import org.springframework.cloud.gateway.filter.ratelimit.KeyResolver;
import org.springframework.cloud.gateway.filter.ratelimit.RedisRateLimiter;
import org.springframework.cloud.gateway.route.Route;
import org.springframework.cloud.gateway.support.ServerWebExchangeUtils;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

/**
 * Optional Redis-backed rate limiting for the REST API route.
 *
 * <p>Every bean here exists only when {@code skillcheck.gateway.rate-limit.enabled=true}. With the
 * default {@code false} the gateway creates no limiter, sends no Redis command and the Redis health
 * indicator is disabled, so the base Compose stack and CI run without Redis.</p>
 *
 * <p>Fail-open: Spring Cloud Gateway's {@link RedisRateLimiter} allows the request when Redis
 * cannot be reached (it logs the error and returns "allowed"). Availability is preferred over
 * throttling, so Redis is never part of the gateway health; Redis errors must be monitored.</p>
 *
 * <p>Key: client IP from {@link TrustedProxyKeyResolver} ({@code X-Forwarded-For} is trusted only
 * from the internal Nginx).</p>
 */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(prefix = "skillcheck.gateway.rate-limit", name = "enabled", havingValue = "true")
class RateLimitConfiguration {
    static final String API_ROUTE_ID = "skillcheck-api";

    @Bean
    RedisRateLimiter skillcheckRedisRateLimiter(
            @Value("${skillcheck.gateway.rate-limit.replenish-rate}") int replenishRate,
            @Value("${skillcheck.gateway.rate-limit.burst-capacity}") int burstCapacity,
            @Value("${skillcheck.gateway.rate-limit.requested-tokens}") int requestedTokens) {
        return new RedisRateLimiter(replenishRate, burstCapacity, requestedTokens);
    }

    @Bean
    TrustedProxyKeyResolver clientIpKeyResolver(
            @Value("${skillcheck.gateway.rate-limit.trusted-proxies}") String trustedProxies) {
        return new TrustedProxyKeyResolver(trustedProxies);
    }

    /**
     * Applies the RequestRateLimiter filter to the {@code /api/v1/**} route only; WebSocket
     * handshakes and actuator health are not limited. Runs right after {@link RequestIdFilter}.
     */
    @Bean
    GlobalFilter apiRateLimitFilter(
            RequestRateLimiterGatewayFilterFactory factory,
            RedisRateLimiter skillcheckRedisRateLimiter,
            KeyResolver clientIpKeyResolver,
            @Value("${skillcheck.gateway.rate-limit.replenish-rate}") int replenishRate,
            @Value("${skillcheck.gateway.rate-limit.requested-tokens}") int requestedTokens) {
        GatewayFilter limiter = factory.apply(config -> config
                .setRateLimiter(skillcheckRedisRateLimiter)
                .setKeyResolver(clientIpKeyResolver));
        return new ApiRouteRateLimitFilter(limiter, retryAfterSeconds(replenishRate, requestedTokens));
    }

    /** Seconds until an empty bucket holds enough tokens for one request, rounded up to at least 1. */
    static long retryAfterSeconds(int replenishRate, int requestedTokens) {
        return Math.max(1, Math.ceilDiv((long) requestedTokens, replenishRate));
    }

    private record ApiRouteRateLimitFilter(GatewayFilter limiter, long retryAfterSeconds) implements GlobalFilter, Ordered {
        @Override
        public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
            Route route = exchange.getAttribute(ServerWebExchangeUtils.GATEWAY_ROUTE_ATTR);
            if (route != null && API_ROUTE_ID.equals(route.getId())) {
                // Only the limiter's own 429 gets the header; a 429 sent by Core is passed on unchanged.
                AtomicBoolean forwarded = new AtomicBoolean();
                exchange.getResponse().beforeCommit(() -> Mono.fromRunnable(() -> {
                    if (!forwarded.get() && exchange.getResponse().getStatusCode() == HttpStatus.TOO_MANY_REQUESTS) {
                        exchange.getResponse().getHeaders()
                                .set(HttpHeaders.RETRY_AFTER, Long.toString(retryAfterSeconds));
                    }
                }));
                return limiter.filter(exchange, allowed -> {
                    forwarded.set(true);
                    return chain.filter(allowed);
                });
            }
            return chain.filter(exchange);
        }

        @Override
        public int getOrder() {
            return RequestIdFilter.ORDER + 1;
        }
    }
}
