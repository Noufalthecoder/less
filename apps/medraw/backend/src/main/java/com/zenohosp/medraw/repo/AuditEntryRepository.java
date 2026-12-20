package com.zenohosp.medraw.repo;

import com.zenohosp.medraw.domain.AuditEntry;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuditEntryRepository extends JpaRepository<AuditEntry, Long> {
    List<AuditEntry> findTop200ByBoardIdOrderByAtDesc(UUID boardId);

    List<AuditEntry> findTop200ByOrderByAtDesc();
}
