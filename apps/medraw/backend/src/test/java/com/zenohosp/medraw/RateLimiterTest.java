package com.zenohosp.medraw;

import static org.assertj.core.api.Assertions.assertThat;

import com.zenohosp.medraw.security.RateLimiter;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;

class RateLimiterTest {

    @Test
    void allowsUpToTheLimitPerKeyAndResetsAfterTheWindow() {
        AtomicLong now = new AtomicLong(1_000_000);
        Clock clock = new Clock() {
            public java.time.ZoneId getZone() { return ZoneOffset.UTC; }
            public Clock withZone(java.time.ZoneId z) { return this; }
            public Instant instant() { return Instant.ofEpochMilli(now.get()); }
            public long millis() { return now.get(); }
        };
        RateLimiter limiter = new RateLimiter(3, 60_000, clock);
        for (int i = 0; i < 3; i++) {
            assertThat(limiter.tryAcquire("1.2.3.4")).isTrue();
        }
        assertThat(limiter.tryAcquire("1.2.3.4")).isFalse();
        assertThat(limiter.tryAcquire("5.6.7.8")).isTrue();
        now.addAndGet(60_001);
        assertThat(limiter.tryAcquire("1.2.3.4")).isTrue();
    }

    @Test
    void neverLetsMoreThanTheLimitThroughUnderConcurrency() throws Exception {
        RateLimiter limiter = new RateLimiter(50, 60_000, Clock.systemUTC());
        AtomicInteger allowed = new AtomicInteger();
        var pool = Executors.newFixedThreadPool(16);
        CountDownLatch done = new CountDownLatch(400);
        for (int i = 0; i < 400; i++) {
            pool.submit(() -> {
                if (limiter.tryAcquire("same")) {
                    allowed.incrementAndGet();
                }
                done.countDown();
            });
        }
        done.await();
        pool.shutdown();
        assertThat(allowed.get()).isEqualTo(50);
    }
}
