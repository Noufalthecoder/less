package com.zenohosp.medraw.repo;

import com.zenohosp.medraw.domain.BoardUpdate;
import com.zenohosp.medraw.domain.BoardUpdateId;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BoardUpdateRepository extends JpaRepository<BoardUpdate, BoardUpdateId> {
    List<BoardUpdate> findAllByBoardIdAndSeqGreaterThanOrderBySeqAsc(UUID boardId, long seq);

    long countByBoardIdAndSeqGreaterThan(UUID boardId, long seq);
}
