package com.zenohosp.medraw.integration.storage;

import com.zenohosp.medraw.config.MedrawProperties;
import java.io.InputStream;
import java.net.URI;
import java.time.Duration;
import java.util.Optional;
import java.util.regex.Pattern;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.S3Exception;

/**
 * Bucket storage over the S3 API (Supabase Storage, self-hosted MinIO). The bucket must be private:
 * files are only ever served through this backend after its own access checks.
 * Keys are the content hash, so two uploads of the same bytes write the same object and either may win.
 */
@Slf4j
@Component
@ConditionalOnProperty(name = "medraw.storage.kind", havingValue = "s3")
public class S3BlobStorage implements BlobStorage, AutoCloseable {

    private static final Pattern KEY = Pattern.compile("[0-9a-f]{64}");
    private final S3Client s3;
    private final String bucket;

    public S3BlobStorage(MedrawProperties props) {
        MedrawProperties.Storage cfg = props.storage();
        if (cfg == null || isBlank(cfg.s3Endpoint()) || isBlank(cfg.s3Bucket()) || isBlank(cfg.s3AccessKey())
                || isBlank(cfg.s3SecretKey())) {
            throw new IllegalStateException("medraw.storage.kind=s3 needs MEDRAW_S3_ENDPOINT, MEDRAW_S3_BUCKET, "
                    + "MEDRAW_S3_ACCESS_KEY and MEDRAW_S3_SECRET_KEY");
        }
        this.bucket = cfg.s3Bucket();
        this.s3 = S3Client.builder()
                .endpointOverride(URI.create(cfg.s3Endpoint()))
                .region(Region.of(isBlank(cfg.s3Region()) ? "ap-south-1" : cfg.s3Region()))
                .credentialsProvider(StaticCredentialsProvider.create(
                        AwsBasicCredentials.create(cfg.s3AccessKey(), cfg.s3SecretKey())))
                // Path-style URLs and plain (non-chunked) uploads are what S3-compatible stores handle most reliably.
                .serviceConfiguration(S3Configuration.builder().pathStyleAccessEnabled(true)
                        .chunkedEncodingEnabled(false).build())
                .httpClient(UrlConnectionHttpClient.builder()
                        .connectionTimeout(Duration.ofSeconds(5)).socketTimeout(Duration.ofSeconds(30)).build())
                .build();
        log.info("bucket storage: {} at {}", bucket, cfg.s3Endpoint());
    }

    @Override
    public String put(byte[] data) {
        String key = LocalBlobStorage.sha256(data);
        if (exists(key)) {
            return key;
        }
        try {
            s3.putObject(b -> b.bucket(bucket).key(objectKey(key)).contentType("application/octet-stream"),
                    RequestBody.fromBytes(data));
        } catch (S3Exception e) {
            // Another request stored the identical bytes first: that is success for a content-addressed key.
            if (e.statusCode() != 409 && e.statusCode() != 412) {
                throw e;
            }
        }
        return key;
    }

    @Override
    public Optional<InputStream> open(String key) {
        if (!valid(key)) {
            return Optional.empty();
        }
        try {
            return Optional.of(s3.getObject(b -> b.bucket(bucket).key(objectKey(key))));
        } catch (NoSuchKeyException e) {
            return Optional.empty();
        } catch (S3Exception e) {
            if (e.statusCode() == 404) {
                return Optional.empty();
            }
            throw e;
        }
    }

    @Override
    public boolean exists(String key) {
        if (!valid(key)) {
            return false;
        }
        try {
            s3.headObject(b -> b.bucket(bucket).key(objectKey(key)));
            return true;
        } catch (S3Exception e) {
            if (e.statusCode() == 404 || e.statusCode() == 400) {
                return false;
            }
            throw e;
        }
    }

    @Override
    public void close() {
        s3.close();
    }

    static String objectKey(String sha) {
        return "blobs/" + sha.substring(0, 2) + "/" + sha.substring(2, 4) + "/" + sha;
    }

    private static boolean valid(String key) {
        return key != null && KEY.matcher(key).matches();
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}
