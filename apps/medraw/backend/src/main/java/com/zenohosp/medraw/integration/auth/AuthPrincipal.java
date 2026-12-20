package com.zenohosp.medraw.integration.auth;

import com.zenohosp.medraw.domain.UserRole;
import java.util.UUID;

/** Verified caller identity taken from an access token. */
public record AuthPrincipal(UUID userId, UUID orgId, UserRole role, String displayName) {
}
