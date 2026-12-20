package com.zenohosp.medraw.repo;

import com.zenohosp.medraw.domain.Board;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BoardRepository extends JpaRepository<Board, UUID> {
    Optional<Board> findByIdAndDeletedAtIsNull(UUID id);

    List<Board> findTop200ByCaseIdAndDeletedAtIsNullOrderByUpdatedAtDesc(UUID caseId);

    List<Board> findTop200ByCaseIdIsNullAndDeletedAtIsNullOrderByUpdatedAtDesc();

    List<Board> findTop50ByDeletedAtIsNullOrderByUpdatedAtDesc();

    @Query("select b.caseId, count(b) from Board b where b.caseId is not null and b.deletedAt is null group by b.caseId")
    List<Object[]> countByCase();

    /** Allocates the next per-board sequence number; the row lock serialises concurrent appends. */
    @Query(value = """
            UPDATE boards SET last_seq = last_seq + 1, updated_at = now()
            WHERE id = :id AND deleted_at IS NULL
            RETURNING last_seq
            """, nativeQuery = true)
    List<Long> nextSeq(@Param("id") UUID id);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "UPDATE boards SET title = :title, updated_at = now() WHERE id = :id AND deleted_at IS NULL", nativeQuery = true)
    int renameIfLive(@Param("id") UUID id, @Param("title") String title);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "UPDATE boards SET deleted_at = now() WHERE id = :id AND deleted_at IS NULL", nativeQuery = true)
    int softDeleteIfLive(@Param("id") UUID id);

    /** Storage compaction (see V6 migration). Returns one row: versions removed, sync-log rows removed. */
    @Query(value = "SELECT versions_removed, updates_removed FROM medraw_compact_board(:id, :keepAuto)", nativeQuery = true)
    List<Object[]> compact(@Param("id") UUID id, @Param("keepAuto") int keepAuto);

    @Query(value = "SELECT last_seq FROM boards WHERE id = :id FOR UPDATE", nativeQuery = true)
    List<Long> lockAndGetLastSeq(@Param("id") UUID id);
}
