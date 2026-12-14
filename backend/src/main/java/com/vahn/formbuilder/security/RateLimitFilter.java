package com.vahn.formbuilder.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.vahn.formbuilder.dto.ApiError;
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
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private static final long WINDOW_MS = 60_000L;

    private final boolean enabled;
    private final int authLimitPerMinute;
    private final int writeLimitPerMinute;
    private final int readLimitPerMinute;
    private final ObjectMapper objectMapper;

    private final ConcurrentHashMap<String, Deque<Long>> requestWindows = new ConcurrentHashMap<>();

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
        long now = System.currentTimeMillis();

        Deque<Long> timestamps = requestWindows.computeIfAbsent(key, k -> new ArrayDeque<>());
        boolean allowed;
        int remaining;
        synchronized (timestamps) {
            while (!timestamps.isEmpty() && now - timestamps.peekFirst() >= WINDOW_MS) {
                timestamps.pollFirst();
            }
            if (timestamps.size() < limit) {
                timestamps.addLast(now);
                allowed = true;
                remaining = limit - timestamps.size();
            } else {
                allowed = false;
                remaining = 0;
            }
        }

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
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
