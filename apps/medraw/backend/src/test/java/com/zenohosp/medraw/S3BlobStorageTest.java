package com.zenohosp.medraw;

import static org.assertj.core.api.Assertions.assertThat;

import com.sun.net.httpserver.HttpServer;
import com.zenohosp.medraw.config.MedrawProperties;
import com.zenohosp.medraw.integration.storage.S3BlobStorage;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Drives the real S3 client against a tiny in-process S3 look-alike (path-style PUT / GET / HEAD). */
class S3BlobStorageTest {

    HttpServer server;
    final Map<String, byte[]> objects = new ConcurrentHashMap<>();
    final AtomicInteger puts = new AtomicInteger();
    volatile boolean rejectDuplicatePut;
    S3BlobStorage storage;

    @BeforeEach
    void start() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.setExecutor(Executors.newFixedThreadPool(8));
        server.createContext("/", ex -> {
            String path = ex.getRequestURI().getPath();
            byte[] body = ex.getRequestBody().readAllBytes();
            switch (ex.getRequestMethod()) {
                case "PUT" -> {
                    puts.incrementAndGet();
                    if (rejectDuplicatePut && objects.containsKey(path)) {
                        byte[] err = "<Error><Code>Duplicate</Code></Error>".getBytes(StandardCharsets.UTF_8);
                        ex.sendResponseHeaders(409, err.length);
                        ex.getResponseBody().write(err);
                    } else {
                        objects.put(path, body);
                        ex.getResponseHeaders().add("ETag", "\"" + md5(body) + "\"");
                        ex.sendResponseHeaders(200, -1);
                    }
                }
                case "HEAD" -> {
                    byte[] found = objects.get(path);
                    if (found != null) {
                        ex.getResponseHeaders().add("Content-Length", String.valueOf(found.length));
                    }
                    ex.sendResponseHeaders(found == null ? 404 : 200, -1);
                }
                case "GET" -> {
                    byte[] found = objects.get(path);
                    if (found == null) {
                        byte[] err = "<Error><Code>NoSuchKey</Code></Error>".getBytes(StandardCharsets.UTF_8);
                        ex.sendResponseHeaders(404, err.length);
                        ex.getResponseBody().write(err);
                    } else {
                        ex.sendResponseHeaders(200, found.length);
                        ex.getResponseBody().write(found);
                    }
                }
                default -> ex.sendResponseHeaders(405, -1);
            }
            ex.close();
        });
        server.start();
        storage = new S3BlobStorage(new MedrawProperties("x".repeat(32), "y".repeat(16), "unused", Duration.ofMinutes(15),
                Duration.ofHours(1), 500, Duration.ofMinutes(10), 1, "zgh-chennai",
                new MedrawProperties.Storage("s3", "http://127.0.0.1:" + server.getAddress().getPort(), "ap-south-1",
                        "medraw", "test-key", "test-secret"), 2, 30, 300, false, "", ""));
    }

    static String md5(byte[] body) {
        try {
            return java.util.HexFormat.of().formatHex(java.security.MessageDigest.getInstance("MD5").digest(body));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    @AfterEach
    void stop() {
        storage.close();
        server.stop(0);
    }

    @Test
    void storesUnderTheContentHashAndReadsBack() throws Exception {
        byte[] data = "chest x-ray bytes".getBytes(StandardCharsets.UTF_8);
        String key = storage.put(data);
        assertThat(key).matches("[0-9a-f]{64}");
        assertThat(objects).containsKey("/medraw/blobs/" + key.substring(0, 2) + "/" + key.substring(2, 4) + "/" + key);
        assertThat(storage.exists(key)).isTrue();
        try (var in = storage.open(key).orElseThrow()) {
            assertThat(in.readAllBytes()).isEqualTo(data);
        }
    }

    @Test
    void sameBytesAreUploadedOnceAndMissingKeysAreEmpty() {
        byte[] data = "same".getBytes(StandardCharsets.UTF_8);
        String first = storage.put(data);
        String second = storage.put(data);
        assertThat(second).isEqualTo(first);
        assertThat(puts.get()).isEqualTo(1);
        assertThat(storage.open("0".repeat(64))).isEmpty();
        assertThat(storage.exists("0".repeat(64))).isFalse();
        assertThat(storage.exists("../../etc/passwd")).isFalse();
        assertThat(storage.open("not-a-hash")).isEmpty();
    }

    @Test
    void concurrentUploadsOfOneFileAllSucceedEvenIfTheBucketRejectsDuplicates() throws Exception {
        rejectDuplicatePut = true;
        byte[] data = "raced".getBytes(StandardCharsets.UTF_8);
        var pool = Executors.newFixedThreadPool(8);
        List<Future<String>> results = new ArrayList<>();
        for (int i = 0; i < 8; i++) {
            results.add(pool.submit(() -> storage.put(data)));
        }
        for (Future<String> f : results) {
            assertThat(f.get()).matches("[0-9a-f]{64}");
        }
        pool.shutdown();
        assertThat(objects).hasSize(1);
    }
}
