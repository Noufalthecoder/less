package com.zenohosp.medraw.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.net.InetAddress;
import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Append-only audit row; the DB trigger rejects UPDATE/DELETE. */
@Entity
@Immutable
@Table(name = "audit_log")
@Getter
@Setter
@NoArgsConstructor
public class AuditEntry {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "org_id", nullable = false)
    private UUID orgId;
    @Column(nullable = false, insertable = false, updatable = false)
    private OffsetDateTime at;
    @Column(name = "actor_user_id")
    private UUID actorUserId;
    @Column(name = "actor_share_id")
    private UUID actorShareId;
    @Column(nullable = false)
    private String action;
    @Column(name = "board_id")
    private UUID boardId;
    @Column(name = "target_type")
    private String targetType;
    @Column(name = "target_id")
    private String targetId;
    @JdbcTypeCode(SqlTypes.INET)
    @Column(columnDefinition = "inet")
    private InetAddress ip;
    @Column(name = "user_agent")
    private String userAgent;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> details = new HashMap<>();
}
