package com.zenohosp.medraw.sync;

import com.zenohosp.medraw.config.MedrawProperties;
import com.zenohosp.medraw.domain.Board;
import com.zenohosp.medraw.domain.BoardAccess;
import com.zenohosp.medraw.domain.BoardUpdate;
import com.zenohosp.medraw.domain.BoardVersion;
import com.zenohosp.medraw.domain.VersionKind;
import com.zenohosp.medraw.integration.auth.AuthPrincipal;
import com.zenohosp.medraw.integration.auth.IdentityProvider;
import com.zenohosp.medraw.repo.BoardRepository;
import com.zenohosp.medraw.repo.BoardUpdateRepository;
import com.zenohosp.medraw.repo.BoardVersionRepository;
import com.zenohosp.medraw.repo.BoardVersionRepository.VersionMark;
import com.zenohosp.medraw.security.ApiException;
import com.zenohosp.medraw.service.AuditService;
import com.zenohosp.medraw.service.BoardAccessService;
import com.zenohosp.medraw.sync.SyncDtos.AppendResponse;
import com.zenohosp.medraw.sync.SyncDtos.AuthorizeResponse;
import com.zenohosp.medraw.sync.SyncDtos.EncodedUpdate;
import com.zenohosp.medraw.sync.SyncDtos.StateResponse;
import com.zenohosp.medraw.sync.SyncDtos.VersionResponse;
import com.zenohosp.medraw.tenant.TenantContext;
import jakarta.persistence.EntityManager;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/** Persistence for the sync server. The backend stores opaque Yjs bytes; it never decodes them. */
@Service
public class BoardSyncService {

    /** Largest single update or snapshot accepted; the sync server keeps documents well below this. */
    static final int MAX_UPDATE_BYTES = 32 * 1024 * 1024;
    private static final Duration EDIT_AUDIT_EVERY = Duration.ofMinutes(10);

    private final IdentityProvider identity;
    private final BoardRepository boards;
    private final BoardUpdateRepository updates;
    private final BoardVersionRepository versions;
    private final BoardAccessService access;
    private final AuditService audit;
    private final MedrawProperties props;
    private final EntityManager em;
    private final TransactionTemplate tx;
    private final Clock clock;
    private final Map<String, Instant> lastEditAudit = new ConcurrentHashMap<>();
    /** Newest snapshot per board (sequence it covers, when it was taken): saves a query on every append. */
    private final Map<UUID, SnapshotMark> latestSnapshot = new ConcurrentHashMap<>();

    private record SnapshotMark(long uptoSeq, Instant at) {
    }

    public BoardSyncService(IdentityProvider identity, BoardRepository boards, BoardUpdateRepository updates,
            BoardVersionRepository versions, BoardAccessService access, AuditService audit, MedrawProperties props,
            EntityManager em, TransactionTemplate tx, Clock clock) {
        this.identity = identity;
        this.boards = boards;
        this.updates = updates;
        this.versions = versions;
        this.access = access;
        this.audit = audit;
        this.props = props;
        this.em = em;
        this.tx = tx;
        this.clock = clock;
    }

    /** Token check happens before any tenant is known; the token's org then scopes the lookup. */
    public AuthorizeResponse authorize(String token, UUID boardId) {
        AuthPrincipal p = identity.verifyAccessToken(token);
        return TenantContext.callAs(p.orgId(), () -> tx.execute(s -> {
            Board b = boards.findByIdAndDeletedAtIsNull(boardId).orElseThrow(ApiException::forbidden);
            BoardAccess level = access.resolve(b, p).orElseThrow(ApiException::forbidden);
            return new AuthorizeResponse(p.userId(), p.orgId(), p.displayName(), level, !level.canEdit(),
                    props.clientSchemaVersion());
        }));
    }

    /**
     * REPEATABLE READ: the snapshot and the log after it are read from one consistent view. Under the default
     * level, compaction committing between the two reads could delete log rows this load still needs.
     */
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public StateResponse state(UUID boardId) {
        Board b = boards.findByIdAndDeletedAtIsNull(boardId).orElseThrow(() -> ApiException.notFound("board"));
        Optional<BoardVersion> snap = versions.findFirstByBoardIdOrderByUptoSeqDescVersionNoDesc(boardId);
        long from = snap.map(BoardVersion::getUptoSeq).orElse(0L);
        Base64.Encoder enc = Base64.getEncoder();
        List<EncodedUpdate> list = updates.findAllByBoardIdAndSeqGreaterThanOrderBySeqAsc(boardId, from).stream()
                .map(u -> new EncodedUpdate(u.getSeq(), enc.encodeToString(u.getUpdate()))).toList();
        return new StateResponse(snap.map(v -> enc.encodeToString(v.getSnapshot())).orElse(null), from, list,
                b.getLastSeq());
    }

    @Transactional
    public AppendResponse append(UUID boardId, UUID userId, byte[] bytes) {
        requireSize(bytes);
        List<Long> next = boards.nextSeq(boardId);
        if (next.isEmpty()) {
            throw ApiException.notFound("board");
        }
        long seq = next.get(0);
        BoardUpdate u = new BoardUpdate();
        u.setBoardId(boardId);
        u.setSeq(seq);
        u.setOrgId(TenantContext.require());
        u.setUserId(userId);
        u.setUpdate(bytes);
        em.persist(u);
        auditEditThrottled(boardId, userId);
        return new AppendResponse(seq, compactionDue(boardId, seq));
    }

    @Transactional
    public VersionResponse saveVersion(UUID boardId, long uptoSeq, byte[] snapshot, VersionKind kind,
            String label, UUID userId) {
        requireSize(snapshot);
        List<Long> locked = boards.lockAndGetLastSeq(boardId);
        if (locked.isEmpty()) {
            throw ApiException.notFound("board");
        }
        if (uptoSeq > locked.get(0)) {
            throw new ApiException(409, "snapshot is ahead of stored updates");
        }
        if (kind == VersionKind.auto) {
            Optional<VersionMark> latest = versions.latestMark(boardId).stream().findFirst();
            if (latest.isPresent() && latest.get().getUptoSeq() >= uptoSeq) {
                return new VersionResponse(latest.get().getId(), latest.get().getVersionNo(), false);
            }
        }
        BoardVersion v = new BoardVersion();
        v.setOrgId(TenantContext.require());
        v.setBoardId(boardId);
        v.setVersionNo(versions.maxVersionNo(boardId) + 1);
        v.setUptoSeq(uptoSeq);
        v.setKind(kind);
        v.setLabel(label == null || label.isBlank() ? null : label.trim());
        v.setSnapshot(snapshot);
        v.setCreatedBy(userId);
        versions.saveAndFlush(v);
        // Dropped rather than updated: if this transaction rolls back, the next append simply reloads it.
        latestSnapshot.remove(boardId);
        if (kind == VersionKind.auto && props.keepAutoVersions() >= 2) {
            boards.compact(boardId, props.keepAutoVersions());
        }
        if (kind == VersionKind.manual && userId != null) {
            audit.record(userId, "version.create", boardId, "board_version", v.getId().toString(),
                    Map.of("versionNo", v.getVersionNo()));
        }
        return new VersionResponse(v.getId(), v.getVersionNo(), true);
    }

    private boolean compactionDue(UUID boardId, long seq) {
        SnapshotMark mark = latestSnapshot.get(boardId);
        if (mark == null) {
            mark = versions.latestMark(boardId).stream().findFirst()
                    .map(v -> new SnapshotMark(v.getUptoSeq(), v.getCreatedAt().toInstant()))
                    .orElseGet(() -> new SnapshotMark(0, boards.findById(boardId).orElseThrow().getCreatedAt().toInstant()));
            if (latestSnapshot.size() > 20_000) {
                latestSnapshot.clear();
            }
            latestSnapshot.put(boardId, mark);
        }
        if (seq - mark.uptoSeq() >= props.compactionEveryUpdates()) {
            return true;
        }
        return seq > mark.uptoSeq() && mark.at().plus(props.compactionEvery()).isBefore(clock.instant());
    }

    private void auditEditThrottled(UUID boardId, UUID userId) {
        if (userId == null) {
            return;
        }
        Instant now = clock.instant();
        String key = boardId + ":" + userId;
        boolean[] due = {false};
        lastEditAudit.compute(key, (k, last) -> {
            if (last == null || last.plus(EDIT_AUDIT_EVERY).isBefore(now)) {
                due[0] = true;
                return now;
            }
            return last;
        });
        if (due[0]) {
            audit.record(userId, "board.edit", boardId, "board", boardId.toString(), Map.of());
        }
        // Entries older than the throttle window carry no information; drop them so the map cannot grow forever.
        if (lastEditAudit.size() > 20_000) {
            lastEditAudit.values().removeIf(t -> t.plus(EDIT_AUDIT_EVERY).isBefore(now));
        }
    }

    private static void requireSize(byte[] bytes) {
        if (bytes == null || bytes.length == 0 || bytes.length > MAX_UPDATE_BYTES) {
            throw new ApiException(413, "update size out of range");
        }
    }
}
