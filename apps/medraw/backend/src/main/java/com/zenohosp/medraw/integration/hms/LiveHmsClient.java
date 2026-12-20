package com.zenohosp.medraw.integration.hms;

import java.util.List;
import java.util.Optional;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/** TODO live: call the ZenoHosp HMS REST API (medraw.live.hms-base-url). */
@Component
@Profile("live")
public class LiveHmsClient implements HmsClient {

    @Override
    public List<HmsCase> listCases(String tenantRef) {
        throw new UnsupportedOperationException("HMS integration not configured yet");
    }

    @Override
    public Optional<HmsCase> findCase(String tenantRef, String caseRef) {
        throw new UnsupportedOperationException("HMS integration not configured yet");
    }

    @Override
    public Optional<HmsPatient> findPatient(String tenantRef, String patientRef) {
        throw new UnsupportedOperationException("HMS integration not configured yet");
    }
}
