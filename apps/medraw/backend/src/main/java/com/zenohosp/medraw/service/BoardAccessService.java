package com.zenohosp.medraw.service;

import com.zenohosp.medraw.domain.Board;
import com.zenohosp.medraw.domain.BoardAccess;
import com.zenohosp.medraw.integration.auth.AuthPrincipal;
import com.zenohosp.medraw.repo.BoardMemberRepository;
import java.util.Optional;
import org.springframework.stereotype.Service;

/**
 * First cut: explicit membership decides the role; any other user of the same hospital edits.
 * Row-level security already guarantees the board belongs to the caller's hospital.
 */
@Service
public class BoardAccessService {

    private final BoardMemberRepository members;

    public BoardAccessService(BoardMemberRepository members) {
        this.members = members;
    }

    public Optional<BoardAccess> resolve(Board board, AuthPrincipal user) {
        if (board == null || board.getDeletedAt() != null || !board.getOrgId().equals(user.orgId())) {
            return Optional.empty();
        }
        return Optional.of(members.findByBoardIdAndUserId(board.getId(), user.userId())
                .map(m -> m.getAccess())
                .orElse(BoardAccess.editor));
    }
}
