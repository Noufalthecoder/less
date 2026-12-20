package com.zenohosp.medraw.integration.storage;

import com.zenohosp.medraw.config.MedrawProperties;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.FileAlreadyExistsException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Optional;
import java.util.regex.Pattern;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/** Stores blobs under ./data/blobs/ab/cd/<sha256>; writes via temp file + atomic move so concurrent puts are safe. */
@Component
@ConditionalOnProperty(name = "medraw.storage.kind", havingValue = "local", matchIfMissing = true)
public class LocalBlobStorage implements BlobStorage {

    private static final Pattern KEY = Pattern.compile("[0-9a-f]{64}");
    private final Path root;

    public LocalBlobStorage(MedrawProperties props) throws IOException {
        this.root = Path.of(props.blobDir()).toAbsolutePath().normalize();
        Files.createDirectories(root);
    }

    @Override
    public String put(byte[] data) {
        String key = sha256(data);
        Path target = pathFor(key);
        if (Files.exists(target)) {
            return key;
        }
        try {
            Files.createDirectories(target.getParent());
            Path tmp = Files.createTempFile(target.getParent(), key, ".tmp");
            try {
                Files.write(tmp, data);
                Files.move(tmp, target, StandardCopyOption.ATOMIC_MOVE);
            } catch (FileAlreadyExistsException ignored) {
                // another writer stored identical bytes first
            } finally {
                Files.deleteIfExists(tmp);
            }
            return key;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @Override
    public Optional<InputStream> open(String key) {
        if (!exists(key)) {
            return Optional.empty();
        }
        try {
            return Optional.of(Files.newInputStream(pathFor(key)));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @Override
    public boolean exists(String key) {
        return key != null && KEY.matcher(key).matches() && Files.exists(pathFor(key));
    }

    private Path pathFor(String key) {
        if (!KEY.matcher(key).matches()) {
            throw new IllegalArgumentException("bad blob key");
        }
        return root.resolve(key.substring(0, 2)).resolve(key.substring(2, 4)).resolve(key);
    }

    static String sha256(byte[] data) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(data));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
