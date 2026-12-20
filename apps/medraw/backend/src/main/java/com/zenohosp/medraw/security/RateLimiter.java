package com.zenohosp.medraw.security;

import java.time.Clock;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Small fixed-window limiter kept in memory (one backend instance). Used where an anonymous caller can make
 * the server create something, so one address cannot do it without bound.
 */
public class RateLimiter {

    private record Window(long startedAtMs, int count) {
    }

    private final int limit;
    private final long windowMs;
    private final Clock clock;
    private final Map<String, Window> windows = new ConcurrentHashMap<>();

    public RateLimiter(int limit, long windowMs, Clock clock) {
        this.limit = limit;
        this.windowMs = windowMs;
        this.clock = clock;
    }

    /** True once the key has used up its window; does not count as a call. */
    public boolean isSpent(String key) {
        Window w = windows.get(key);
        return w != null && clock.millis() - w.startedAtMs() < windowMs && w.count() >= limit;
    }

    /** True if this call is within the limit for the key; counts it either way. */
    public boolean tryAcquire(String key) {
        long now = clock.millis();
        if (windows.size() > 50_000) {
            windows.values().removeIf(w -> now - w.startedAtMs() >= windowMs);
        }
        Window after = windows.compute(key, (k, w) ->
                w == null || now - w.startedAtMs() >= windowMs ? new Window(now, 1) : new Window(w.startedAtMs(), w.count() + 1));
        return after.count() <= limit;
    }
}
