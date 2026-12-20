package com.zenohosp.medraw.integration.storage;

import java.io.InputStream;
import java.util.Optional;

/** Content-addressed file storage; keys are sha256 hex so the same bytes are stored once. */
public interface BlobStorage {

    String put(byte[] data);

    Optional<InputStream> open(String key);

    boolean exists(String key);
}
