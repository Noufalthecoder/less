package com.zenohosp.medraw.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** One merged Yjs update appended by the sync server. Append-only. */
@Entity
@Table(name = "board_updates")
@IdClass(BoardUpdateId.class)
@Getter
@Setter
@NoArgsConstructor
public class BoardUpdate {
    @Id
    @Column(name = "board_id")
    private UUID boardId;
    @Id
    private long seq;
    @Column(name = "org_id", nullable = false)
    private UUID orgId;
    @Column(name = "user_id")
    private UUID userId;
    @Column(name = "\"update\"", nullable = false)
    private byte[] update;
    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private OffsetDateTime createdAt;
}
