package com.zenohosp.medraw.repo;

import com.zenohosp.medraw.domain.NotificationOutbox;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificationOutboxRepository extends JpaRepository<NotificationOutbox, UUID> {
    List<NotificationOutbox> findTop100ByOrderByCreatedAtDesc();
}
