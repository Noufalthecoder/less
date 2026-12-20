package com.zenohosp.medraw.integration.auth;

import java.time.Instant;

public record AuthTokens(String accessToken, Instant accessExpiresAt, String refreshToken, AuthPrincipal principal) {
}
