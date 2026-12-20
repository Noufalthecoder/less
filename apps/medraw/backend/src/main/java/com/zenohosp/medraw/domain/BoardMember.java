package com.zenohosp.medraw.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "board_members")
@IdClass(BoardMemberId.class)
@Getter
@Setter
@NoArgsConstructor
public class BoardMember {
    @Id
    @Column(name = "board_id")
    private UUID boardId;
    @Id
    @Column(name = "user_id")
    private UUID userId;
    @Column(name = "org_id", nullable = false)
    private UUID orgId;
    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(nullable = false, columnDefinition = "board_access")
    private BoardAccess access;
    @Column(name = "added_by", nullable = false)
    private UUID addedBy;
    @Column(name = "added_at", nullable = false, insertable = false, updatable = false)
    private OffsetDateTime addedAt;
}
