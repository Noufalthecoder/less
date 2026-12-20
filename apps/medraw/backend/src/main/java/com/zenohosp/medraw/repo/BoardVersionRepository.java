package com.zenohosp.medraw.repo;

import com.zenohosp.medraw.domain.BoardVersion;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BoardVersionRepository extends JpaRepository<BoardVersion, UUID> {
    Optional<BoardVersion> findFirstByBoardIdOrderByUptoSeqDescVersionNoDesc(UUID boardId);

    List<BoardVersion> findAllByBoardIdOrderByVersionNoDesc(UUID boardId);

    /** Numbers of a version without its snapshot bytes (which can be megabytes). */
    interface VersionMark {
        UUID getId();

        int getVersionNo();

        long getUptoSeq();

        java.time.OffsetDateTime getCreatedAt();
    }

    @Query("""
            select v.id as id, v.versionNo as versionNo, v.uptoSeq as uptoSeq, v.createdAt as createdAt
            from BoardVersion v where v.boardId = :boardId order by v.uptoSeq desc, v.versionNo desc limit 1
            """)
    List<VersionMark> latestMark(@Param("boardId") UUID boardId);

    @Query("select coalesce(max(v.versionNo), 0) from BoardVersion v where v.boardId = :boardId")
    int maxVersionNo(@Param("boardId") UUID boardId);
}
