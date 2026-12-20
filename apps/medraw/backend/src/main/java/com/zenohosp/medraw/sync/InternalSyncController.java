package com.zenohosp.medraw.sync;

import com.zenohosp.medraw.integration.auth.AuthException;
import com.zenohosp.medraw.security.ApiException;
import com.zenohosp.medraw.sync.SyncDtos.AppendResponse;
import com.zenohosp.medraw.sync.SyncDtos.AuthorizeRequest;
import com.zenohosp.medraw.sync.SyncDtos.AuthorizeResponse;
import com.zenohosp.medraw.sync.SyncDtos.StateResponse;
import com.zenohosp.medraw.sync.SyncDtos.VersionResponse;
import com.zenohosp.medraw.tenant.TenantContext;
import jakarta.validation.Valid;
import com.zenohosp.medraw.domain.VersionKind;
import java.util.UUID;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Called only by the sync server with X-Internal-Secret (see InternalSecretFilter). */
@RestController
@RequestMapping("/internal/sync")
public class InternalSyncController {

    private final BoardSyncService sync;

    public InternalSyncController(BoardSyncService sync) {
        this.sync = sync;
    }

    @PostMapping("/authorize")
    public AuthorizeResponse authorize(@Valid @RequestBody AuthorizeRequest req) {
        try {
            return sync.authorize(req.token(), req.boardId());
        } catch (AuthException e) {
            throw new ApiException(403, "invalid token");
        }
    }

    @GetMapping("/boards/{id}/state")
    public StateResponse state(@PathVariable UUID id) {
        requireTenant();
        return sync.state(id);
    }

    /** Raw Yjs bytes in the body: no base64, no JSON string limits. */
    @PostMapping(value = "/boards/{id}/updates", consumes = MediaType.APPLICATION_OCTET_STREAM_VALUE)
    public AppendResponse append(@PathVariable UUID id, @RequestParam(required = false) UUID userId,
            @RequestBody byte[] update) {
        requireTenant();
        return sync.append(id, userId, update);
    }

    @PostMapping(value = "/boards/{id}/versions", consumes = MediaType.APPLICATION_OCTET_STREAM_VALUE)
    public VersionResponse version(@PathVariable UUID id, @RequestParam long uptoSeq,
            @RequestParam(defaultValue = "auto") VersionKind kind, @RequestParam(required = false) String label,
            @RequestParam(required = false) UUID userId, @RequestBody byte[] snapshot) {
        requireTenant();
        return sync.saveVersion(id, uptoSeq, snapshot, kind, label, userId);
    }

    private static void requireTenant() {
        if (TenantContext.current() == null) {
            throw new ApiException(400, "X-Org-Id header required");
        }
    }
}
