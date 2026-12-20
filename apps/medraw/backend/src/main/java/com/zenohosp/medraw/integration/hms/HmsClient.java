package com.zenohosp.medraw.integration.hms;

import java.util.List;
import java.util.Optional;

/** Cases, patient display names and care teams from ZenoHosp HMS. */
public interface HmsClient {

    List<HmsCase> listCases(String tenantRef);

    Optional<HmsCase> findCase(String tenantRef, String caseRef);

    Optional<HmsPatient> findPatient(String tenantRef, String patientRef);
}
