package com.zenohosp.medraw.integration.hms;

/** Display data fetched at runtime from HMS; never stored in medraw tables. */
public record HmsPatient(String ref, String displayName, Integer age, String sex) {
}
