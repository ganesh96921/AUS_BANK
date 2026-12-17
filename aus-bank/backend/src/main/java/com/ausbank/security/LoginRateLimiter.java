package com.ausbank.security;

import com.ausbank.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Minimal in-memory sliding-window rate limiter used to throttle repeated failed
 * sign-in attempts per identifier. Sufficient for a single-node deployment.
 */
@Component
public class LoginRateLimiter {

    private final Map<String, Deque<Instant>> hits = new ConcurrentHashMap<>();

    /** Throws HTTP 429 when the key has reached the maximum number of attempts. */
    public void assertAllowed(String key, int max, int windowSeconds) {
        Deque<Instant> deque = hits.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (deque) {
            prune(deque, windowSeconds);
            if (deque.size() >= max) {
                throw new ApiException("Too many attempts. Please try again in a few minutes.",
                        HttpStatus.TOO_MANY_REQUESTS);
            }
        }
    }

    /** Records an attempt (call this only on failure). */
    public void record(String key, int windowSeconds) {
        Deque<Instant> deque = hits.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (deque) {
            prune(deque, windowSeconds);
            deque.addLast(Instant.now());
        }
    }

    /** Clears the counter, e.g. after a successful authentication. */
    public void reset(String key) {
        hits.remove(key);
    }

    private void prune(Deque<Instant> deque, int windowSeconds) {
        Instant cutoff = Instant.now().minusSeconds(windowSeconds);
        while (!deque.isEmpty() && deque.peekFirst().isBefore(cutoff)) {
            deque.pollFirst();
        }
    }
}
