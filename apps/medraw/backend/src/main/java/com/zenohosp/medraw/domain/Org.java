package com.zenohosp.medraw.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "orgs")
@Getter
@NoArgsConstructor
public class Org {
    @Id
    private UUID id;
    @Column(nullable = false)
    private String name;
    @Column(name = "hms_tenant_ref", nullable = false, unique = true)
    private String hmsTenantRef;
    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private OffsetDateTime createdAt;
}
