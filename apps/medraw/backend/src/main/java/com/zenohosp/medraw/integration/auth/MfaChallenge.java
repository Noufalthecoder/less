package com.zenohosp.medraw.integration.auth;

import java.time.Instant;

/** devCode is only filled by the local mock so the fake code can be shown on screen. */
public record MfaChallenge(String challengeId, Instant expiresAt, String devCode) {
}
