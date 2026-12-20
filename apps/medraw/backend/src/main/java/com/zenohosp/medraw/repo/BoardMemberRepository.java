package com.zenohosp.medraw.repo;

import com.zenohosp.medraw.domain.BoardMember;
import com.zenohosp.medraw.domain.BoardMemberId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BoardMemberRepository extends JpaRepository<BoardMember, BoardMemberId> {
    Optional<BoardMember> findByBoardIdAndUserId(UUID boardId, UUID userId);

    List<BoardMember> findAllByBoardId(UUID boardId);
}
