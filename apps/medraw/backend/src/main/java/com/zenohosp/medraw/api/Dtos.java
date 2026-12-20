package com.zenohosp.medraw.api;

import com.zenohosp.medraw.domain.BoardAccess;
import com.zenohosp.medraw.domain.UserRole;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.UUID;

public final class Dtos {

    private Dtos() {
    }

    public record UserDto(UUID id, String displayName, UserRole role, UUID orgId) {
    }

    public record LoginRequest(@NotNull UUID userId) {
    }

    public record MfaRequest(@NotBlank @Size(max = 100) String challengeId, @NotBlank @Size(max = 12) String code) {
    }

    public record GuestRequest(@Size(max = 128) String guestKey, @Size(max = 200) String displayName,
            @Size(max = 128) String accessCode) {
    }

    public record GuestResponse(String guestKey, TokenResponse session) {
    }

    public record RefreshRequest(@NotBlank @Size(max = 200) String refreshToken) {
    }

    public record TokenResponse(String accessToken, Instant accessExpiresAt, String refreshToken, UserDto user) {
    }

    public record CaseDto(String caseRef, String patientRef, String patientName, Integer patientAge, String patientSex,
            String title, String ward, String bed, String department, long boardCount) {
    }

    public record BoardDto(UUID id, String title, String caseRef, String caseTitle, long lastSeq,
            OffsetDateTime createdAt, OffsetDateTime updatedAt, UUID createdBy) {
    }

    public record BoardDetailDto(BoardDto board, BoardAccess access, String patientName, String ward, String bed) {
    }

    /** source: "library" = curated models shared by all hospitals, "uploaded" = this hospital's own files. */
    public record ModelDto(UUID id, String title, long byteSize, OffsetDateTime createdAt, String source, String category,
            String license, String attribution, String sourceUrl, java.util.List<String> keywords, Integer parts,
            UUID thumbnailAssetId) {
    }

    public record ImageDto(UUID assetId, String mime, long byteSize) {
    }

    public record CreateBoardRequest(@NotBlank @Size(max = 200) String title, @Size(max = 100) String caseRef) {
    }

    public record RenameBoardRequest(@NotBlank @Size(max = 200) String title) {
    }
}
