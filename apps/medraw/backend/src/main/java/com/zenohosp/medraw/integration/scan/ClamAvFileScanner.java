package com.zenohosp.medraw.integration.scan;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/** TODO live: stream to a self-hosted ClamAV (clamd INSTREAM). */
@Component
@Profile("live")
public class ClamAvFileScanner implements FileScanner {

    @Override
    public ScanResult scan(String fileName, byte[] data) {
        throw new UnsupportedOperationException("ClamAV not configured yet");
    }
}
