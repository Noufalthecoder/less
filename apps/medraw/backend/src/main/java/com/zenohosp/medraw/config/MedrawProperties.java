package com.zenohosp.medraw.config;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "medraw")
public record MedrawProperties(
        String jwtSecret,
        String internalSecret,
        String blobDir,
        Duration accessTokenTtl,
        Duration refreshTokenTtl,
        int compactionEveryUpdates,
        Duration compactionEvery,
        int clientSchemaVersion,
        String guestOrgRef,
        Storage storage,
        int uploadConcurrency,
        int keepAutoVersions,
        int newGuestsPerTenMinutes,
        boolean devLoginEnabled,
        String syncUrl,
        String accessCode) {

    /** Where uploaded files live. kind "local" needs nothing else; "s3" needs the bucket settings. */
    public record Storage(String kind, String s3Endpoint, String s3Region, String s3Bucket, String s3AccessKey,
            String s3SecretKey) {
    }

    public MedrawProperties {
        if (jwtSecret == null || jwtSecret.length() < 32) {
            throw new IllegalArgumentException("medraw.jwt-secret must be at least 32 characters (run scripts/db-setup)");
        }
        if (internalSecret == null || internalSecret.length() < 16) {
            throw new IllegalArgumentException("medraw.internal-secret must be at least 16 characters");
        }
    }
}
