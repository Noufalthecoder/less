package com.zenohosp.medraw.integration.hms;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.stereotype.Component;

/** Reads fake HMS data from classpath:mock-hms/{tenantRef}.json once at startup; immutable afterwards. */
@Component
@Profile("!live")
public class MockHmsClient implements HmsClient {

    private record Fixture(List<HmsPatient> patients, List<HmsCase> cases) {
    }

    private final Map<String, Fixture> byTenant;

    public MockHmsClient(ObjectMapper mapper) throws IOException {
        Map<String, Fixture> loaded = new HashMap<>();
        for (Resource r : new PathMatchingResourcePatternResolver().getResources("classpath:mock-hms/*.json")) {
            String name = r.getFilename();
            if (name == null) {
                continue;
            }
            try (InputStream in = r.getInputStream()) {
                Fixture f = mapper.readValue(in, Fixture.class);
                loaded.put(name.substring(0, name.length() - ".json".length()),
                        new Fixture(List.copyOf(f.patients()), List.copyOf(f.cases())));
            }
        }
        this.byTenant = Map.copyOf(loaded);
    }

    @Override
    public List<HmsCase> listCases(String tenantRef) {
        Fixture f = byTenant.get(tenantRef);
        return f == null ? List.of() : f.cases();
    }

    @Override
    public Optional<HmsCase> findCase(String tenantRef, String caseRef) {
        return listCases(tenantRef).stream().filter(c -> c.caseRef().equals(caseRef)).findFirst();
    }

    @Override
    public Optional<HmsPatient> findPatient(String tenantRef, String patientRef) {
        Fixture f = byTenant.get(tenantRef);
        return f == null ? Optional.empty()
                : f.patients().stream().filter(p -> p.ref().equals(patientRef)).findFirst();
    }
}
