package com.vahn.formbuilder.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.vahn.formbuilder.dto.ApiError;
import io.github.resilience4j.ratelimiter.RateLimiter;
import io.github.resilience4j.ratelimiter.RateLimiterConfig;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.util.Map;

@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private final boolean enabled;
    private final int authLimitPerMinute;
    private final int writeLimitPerMinute;
    private final int readLimitPerMinute;
    private final ObjectMapper objectMapper;
    private final Cache<String, RateLimiter> limiterCache;

    public RateLimitFilter(
            @Value("${app.rate-limit.enabled:true}") boolean enabled,
            @Value("${app.rate-limit.auth-per-minute:15}") int authLimitPerMinute,
            @Value("${app.rate-limit.write-per-minute:60}") int writeLimitPerMinute,
            @Value("${app.rate-limit.read-per-minute:120}") int readLimitPerMinute,
            ObjectMapper objectMapper) {
        this.enabled = enabled;
        this.authLimitPerMinute = authLimitPerMinute;
        this.writeLimitPerMinute = writeLimitPerMinute;
        this.readLimitPerMinute = readLimitPerMinute;
        this.objectMapper = objectMapper;
        this.limiterCache = Caffeine.newBuilder()
                .maximumSize(10_000)
                .expireAfterAccess(Duration.ofMinutes(15))
                .build();
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain) throws ServletException, IOException {

        if (!enabled) {
            filterChain.doFilter(request, response);
            return;
        }

        String path = request.getRequestURI();
        if (!path.startsWith("/api/")) {
            filterChain.doFilter(request, response);
            return;
        }

        String bucket;
        int limit;
        if (path.startsWith("/api/auth/")) {
            bucket = "auth";
            limit = authLimitPerMinute;
        } else if ("GET".equalsIgnoreCase(request.getMethod())) {
            bucket = "read";
            limit = readLimitPerMinute;
        } else {
            bucket = "write";
            limit = writeLimitPerMinute;
        }

        String clientIp = extractClientIp(request);
        String key = clientIp + ":" + bucket;

        RateLimiter limiter = limiterCache.get(key, k -> RateLimiter.of(k, RateLimiterConfig.custom()
                .limitForPeriod(limit)
                .limitRefreshPeriod(Duration.ofMinutes(1))
                .timeoutDuration(Duration.ZERO)
                .build()));

        boolean allowed = limiter.acquirePermission();
        int remaining = Math.max(0, limiter.getMetrics().getAvailablePermissions());

        response.setHeader("X-RateLimit-Limit", String.valueOf(limit));
        response.setHeader("X-RateLimit-Remaining", String.valueOf(remaining));

        if (!allowed) {
            response.setStatus(429);
            response.setHeader("Retry-After", "60");
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            objectMapper.writeValue(response.getWriter(),
                    ApiError.of(429, "Too Many Requests",
                            "Rate limit exceeded for " + bucket + " endpoints. Please retry in 60 seconds.",
                            Map.of()));
            return;
        }

        filterChain.doFilter(request, response);
    }

    private String extractClientIp(HttpServletRequest request) {
        // Relies on server.forward-headers-strategy=native (Tomcat RemoteIpValve)
        // which resolves the real client IP right-to-left across trusted internal proxies,
        // preventing clients from spoofing arbitrary X-Forwarded-For headers.
        return request.getRemoteAddr();
    }
}
