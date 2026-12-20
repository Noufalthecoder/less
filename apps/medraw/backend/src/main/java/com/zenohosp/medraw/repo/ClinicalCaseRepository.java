package com.zenohosp.medraw.repo;

import com.zenohosp.medraw.domain.ClinicalCase;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ClinicalCaseRepository extends JpaRepository<ClinicalCase, UUID> {
    Optional<ClinicalCase> findByHmsCaseRef(String hmsCaseRef);

    List<ClinicalCase> findAllByIdIn(Collection<UUID> ids);

    /** Race-safe upsert: concurrent first boards on one case create exactly one row. */
    @Modifying
    @Query(value = """
            INSERT INTO cases (org_id, hms_case_ref, hms_patient_ref, title, created_by)
            VALUES (:orgId, :caseRef, :patientRef, :title, :createdBy)
            ON CONFLICT (org_id, hms_case_ref) DO NOTHING
            """, nativeQuery = true)
    int insertIfAbsent(@Param("orgId") UUID orgId, @Param("caseRef") String caseRef,
            @Param("patientRef") String patientRef, @Param("title") String title,
            @Param("createdBy") UUID createdBy);
}
