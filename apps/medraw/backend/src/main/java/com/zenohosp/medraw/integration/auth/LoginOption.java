package com.zenohosp.medraw.integration.auth;

import com.zenohosp.medraw.domain.UserRole;
import java.util.UUID;

public record LoginOption(UUID userId, String displayName, UserRole role, UUID orgId, String orgName) {
}
