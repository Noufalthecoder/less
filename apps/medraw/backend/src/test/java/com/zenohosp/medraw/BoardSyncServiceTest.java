package com.zenohosp.medraw;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.zenohosp.medraw.domain.UserRole;
import com.zenohosp.medraw.domain.VersionKind;
import com.zenohosp.medraw.integration.auth.AuthPrincipal;
import com.zenohosp.medraw.service.BoardService;
import com.zenohosp.medraw.sync.BoardSyncService;
import com.zenohosp.medraw.sync.SyncDtos.StateResponse;
import com.zenohosp.medraw.tenant.TenantContext;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.LongStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

@IntegrationTest
class BoardSyncServiceTest {

    static final AuthPrincipal CONSULTANT = new AuthPrincipal(Fixtures.A_CONSULTANT, Fixtures.ORG_A,
            UserRole.consultant, "Dr. Ananya Rao");

    @Autowired
    BoardService boards;
    @Autowired
    BoardSyncService sync;
    @Autowired
    org.springframework.jdbc.core.JdbcTemplate jdbc;
    @Autowired
    org.springframework.transaction.support.TransactionTemplate tx;

    private UUID newBoard() {
        return TenantContext.callAs(Fixtures.ORG_A, () -> boards.create(CONSULTANT, "sync test", null).id());
    }

    private static byte[] raw(int... bytes) {
        byte[] out = new byte[bytes.length];
        for (int i = 0; i < bytes.length; i++) {
            out[i] = (byte) bytes[i];
        }
        return out;
    }

    /** What state() returns for those bytes (the read side still answers JSON with base64). */
    private static String b64(int... bytes) {
        return Base64.getEncoder().encodeToString(raw(bytes));
    }

    @Test
    void concurrentAppendsGetUniqueContiguousSequenceNumbers() throws Exception {
        UUID board = newBoard();
        int writers = 8;
        int each = 25;
        ExecutorService pool = Executors.newFixedThreadPool(writers);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<List<Long>>> futures = new ArrayList<>();
        for (int w = 0; w < writers; w++) {
            futures.add(pool.submit(() -> {
                start.await();
                List<Long> mine = new ArrayList<>();
                for (int i = 0; i < each; i++) {
                    mine.add(TenantContext.callAs(Fixtures.ORG_A,
                            () -> sync.append(board, Fixtures.A_CONSULTANT, raw(1, 2, 3)).seq()));
                }
                return mine;
            }));
        }
        start.countDown();
        List<Long> all = Collections.synchronizedList(new ArrayList<>());
        for (Future<List<Long>> f : futures) {
            all.addAll(f.get());
        }
        pool.shutdown();
        Collections.sort(all);
        assertThat(all).containsExactlyElementsOf(LongStream.rangeClosed(1, writers * each).boxed().toList());
        StateResponse state = TenantContext.callAs(Fixtures.ORG_A, () -> sync.state(board));
        assertThat(state.lastSeq()).isEqualTo(writers * each);
        assertThat(state.updates()).hasSize(writers * each);
    }

    @Test
    void stateReturnsSnapshotPlusLaterUpdates() {
        UUID board = newBoard();
        TenantContext.callAs(Fixtures.ORG_A, () -> {
            sync.append(board, Fixtures.A_CONSULTANT, raw(1));
            sync.append(board, Fixtures.A_CONSULTANT, raw(2));
            sync.saveVersion(board, 2, raw(9, 9), VersionKind.auto, null, null);
            sync.append(board, Fixtures.A_CONSULTANT, raw(3));
            return null;
        });
        StateResponse s = TenantContext.callAs(Fixtures.ORG_A, () -> sync.state(board));
        assertThat(s.snapshot()).isEqualTo(b64(9, 9));
        assertThat(s.uptoSeq()).isEqualTo(2);
        assertThat(s.updates()).extracting(u -> u.seq()).containsExactly(3L);
    }

    @Test
    void snapshotAheadOfStoredUpdatesIsRejected() {
        UUID board = newBoard();
        assertThatThrownBy(() -> TenantContext.callAs(Fixtures.ORG_A,
                () -> sync.saveVersion(board, 5, raw(1), VersionKind.auto, null, null)))
                .hasMessageContaining("ahead");
    }

    @Test
    void autoVersionIsNotDuplicatedForSameSeq() {
        UUID board = newBoard();
        var first = TenantContext.callAs(Fixtures.ORG_A, () -> {
            sync.append(board, Fixtures.A_CONSULTANT, raw(1));
            return sync.saveVersion(board, 1, raw(1), VersionKind.auto, null, null);
        });
        var again = TenantContext.callAs(Fixtures.ORG_A,
                () -> sync.saveVersion(board, 1, raw(1), VersionKind.auto, null, null));
        assertThat(first.created()).isTrue();
        assertThat(again.created()).isFalse();
        assertThat(again.versionNo()).isEqualTo(first.versionNo());
    }

    @Test
    void otherHospitalCannotAppendToBoard() {
        UUID board = newBoard();
        assertThatThrownBy(() -> TenantContext.callAs(Fixtures.ORG_B,
                () -> sync.append(board, Fixtures.B_CONSULTANT, raw(1))))
                .hasMessageContaining("not found");
    }

    @Test
    void compactionBoundsStorageButNeverLosesTheCurrentBoardOrNamedVersions() {
        UUID board = newBoard();
        TenantContext.callAs(Fixtures.ORG_A, () -> {
            for (int i = 1; i <= 40; i++) {
                sync.append(board, Fixtures.A_CONSULTANT, raw(i));
                if (i == 3) {
                    sync.saveVersion(board, 3, raw(100 + i), VersionKind.manual, "Before consultant review", Fixtures.A_CONSULTANT);
                } else {
                    sync.saveVersion(board, i, raw(100 + i), VersionKind.auto, null, null);
                }
            }
            sync.append(board, Fixtures.A_CONSULTANT, raw(41));
            return null;
        });
        StateResponse s = TenantContext.callAs(Fixtures.ORG_A, () -> sync.state(board));
        assertThat(s.uptoSeq()).isEqualTo(40);
        assertThat(s.snapshot()).isEqualTo(b64(140));
        assertThat(s.updates()).extracting(u -> u.seq()).containsExactly(41L);
        var counts = TenantContext.callAs(Fixtures.ORG_A, () -> tx.execute(t -> jdbc.queryForMap("""
                select (select count(*) from board_versions where board_id = ? and kind = 'auto') as autos,
                       (select count(*) from board_versions where board_id = ? and kind = 'manual') as manuals,
                       (select min(seq) from board_updates where board_id = ?) as oldest_update
                """, board, board, board)));
        assertThat(((Number) counts.get("autos")).intValue()).isEqualTo(30);
        assertThat(((Number) counts.get("manuals")).intValue()).isEqualTo(1);
        // The log is kept back to the second newest snapshot (seq 39), as a safety margin.
        assertThat(((Number) counts.get("oldest_update")).longValue()).isEqualTo(40L);
    }

    @Test
    void compactionCannotBeUsedOnAnotherHospitalsBoardAndTheAppCannotDeleteDirectly() {
        UUID board = newBoard();
        TenantContext.callAs(Fixtures.ORG_A, () -> sync.append(board, Fixtures.A_CONSULTANT, raw(1)));
        assertThatThrownBy(() -> TenantContext.callAs(Fixtures.ORG_B, () -> tx.execute(t ->
                jdbc.queryForList("select * from medraw_compact_board(?, 5)", board))))
                .hasStackTraceContaining("not in the current hospital");
        assertThatThrownBy(() -> TenantContext.callAs(Fixtures.ORG_A, () -> tx.execute(t ->
                jdbc.queryForList("select * from medraw_compact_board(?, 1)", board))))
                .hasStackTraceContaining("keep at least 2");
        assertThatThrownBy(() -> TenantContext.callAs(Fixtures.ORG_A, () -> tx.execute(t ->
                jdbc.update("delete from board_updates where board_id = ?", board))))
                .hasStackTraceContaining("permission denied");
    }
}
