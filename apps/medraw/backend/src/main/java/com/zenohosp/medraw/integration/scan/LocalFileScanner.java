package com.zenohosp.medraw.integration.scan;

import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@Profile("!live")
public class LocalFileScanner implements FileScanner {

    @Override
    public ScanResult scan(String fileName, byte[] data) {
        log.info("mock scan: {} ({} bytes) treated as clean", fileName, data.length);
        return new ScanResult(true, "mock");
    }
}
