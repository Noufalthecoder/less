package com.zenohosp.medraw.service;

import com.zenohosp.medraw.config.MedrawProperties;
import com.zenohosp.medraw.security.ApiException;
import java.util.concurrent.Callable;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import org.springframework.stereotype.Component;

/**
 * Bounds how many uploads are held in memory at once. Each one can be 25 MB (twice while it is being sent
 * on), so without a limit a burst of uploads would exhaust the heap and restart the whole backend.
 * A caller that cannot get a slot in time is told to retry (503), which the web client does by itself.
 */
@Component
public class UploadGate {

    private static final long WAIT_SECONDS = 20;
    private final Semaphore slots;

    public UploadGate(MedrawProperties props) {
        this.slots = new Semaphore(Math.max(1, props.uploadConcurrency()), true);
    }

    public <T> T call(Callable<T> upload) throws Exception {
        boolean acquired;
        try {
            acquired = slots.tryAcquire(WAIT_SECONDS, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ApiException(503, "upload interrupted, please try again");
        }
        if (!acquired) {
            throw new ApiException(503, "the server is busy with other uploads, please try again");
        }
        try {
            return upload.call();
        } finally {
            slots.release();
        }
    }
}
