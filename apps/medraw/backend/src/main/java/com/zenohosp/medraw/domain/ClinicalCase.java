package com.zenohosp.medraw.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Local link to an HMS admission; holds references only, never patient identity. */
@Entity
@Table(name = "cases")
@Getter
@Setter
@NoArgsConstructor
public class ClinicalCase {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    @Column(name = "org_id", nullable = false)
    private UUID orgId;
    @Column(name = "hms_case_ref", nullable = false)
    private String hmsCaseRef;
    @Column(name = "hms_patient_ref", nullable = false)
    private String hmsPatientRef;
    @Column(nullable = false)
    private String title;
    @Column(name = "created_by", nullable = false)
    private UUID createdBy;
    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private OffsetDateTime createdAt;
    @Column(name = "archived_at")
    private OffsetDateTime archivedAt;
}
