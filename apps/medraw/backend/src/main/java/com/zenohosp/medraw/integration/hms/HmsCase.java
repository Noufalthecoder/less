package com.zenohosp.medraw.integration.hms;

import java.util.List;

public record HmsCase(String caseRef, String patientRef, String title, String ward, String bed,
        String department, List<String> careTeam) {
}
