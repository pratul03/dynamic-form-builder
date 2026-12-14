package com.vahn.formbuilder.config;

import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;
import org.springframework.stereotype.Component;

import java.time.Instant;

@Component("service")
public class HealthConfig implements HealthIndicator {

    @Override
    public Health health() {
        return Health.up()
                .withDetail("timestamp", Instant.now().toString())
                .build();
    }
}
