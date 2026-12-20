package com.zenohosp.medraw.sync;

import com.zenohosp.medraw.domain.BoardAccess;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.UUID;

public final class SyncDtos {

    private SyncDtos() {
    }

    public record AuthorizeRequest(@NotBlank String token, @NotNull UUID boardId) {
    }

    public record AuthorizeResponse(UUID userId, UUID orgId, String displayName, BoardAccess access,
            boolean readOnly, int clientSchemaVersion) {
    }

    public record EncodedUpdate(long seq, String update) {
    }

    /** snapshot (base64) covers seq 1..uptoSeq; updates follow it in order. */
    public record StateResponse(String snapshot, long uptoSeq, List<EncodedUpdate> updates, long lastSeq) {
    }

    public record AppendResponse(long seq, boolean compactionDue) {
    }

    public record VersionResponse(UUID id, int versionNo, boolean created) {
    }
}
