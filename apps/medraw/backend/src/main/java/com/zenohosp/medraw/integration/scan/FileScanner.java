package com.zenohosp.medraw.integration.scan;

/** Malware scan of uploads before they are stored. */
public interface FileScanner {

    ScanResult scan(String fileName, byte[] data);
}
