package com.zenohosp.medraw.sync;

import com.zenohosp.medraw.config.MedrawProperties;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/** Calls the sync server with the shared secret; best effort, so a lost call only delays the news to the next change. */
@Slf4j
@Component
public class HttpSyncNotifier implements SyncNotifier {

    // HTTP/1.1 only: an h2c upgrade header would be taken for a WebSocket handshake by the sync server.
    private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(2)).build();
    private final String baseUrl;
    private final String secret;

    @Autowired
    public HttpSyncNotifier(MedrawProperties props) {
        this(props.syncUrl(), props.internalSecret());
    }

    public HttpSyncNotifier(String baseUrl, String secret) {
        this.baseUrl = baseUrl == null ? "" : baseUrl.trim().replaceAll("/+$", "");
        this.secret = secret;
    }

    @Override
    public CompletableFuture<Boolean> boardGone(UUID boardId) {
        if (baseUrl.isEmpty()) {
            return CompletableFuture.completedFuture(false);
        }
        try {
            HttpRequest req = HttpRequest.newBuilder(URI.create(baseUrl + "/internal/boards/" + boardId + "/gone"))
                    .timeout(Duration.ofSeconds(3)).header("X-Internal-Secret", secret)
                    .POST(HttpRequest.BodyPublishers.noBody()).build();
            return http.sendAsync(req, HttpResponse.BodyHandlers.discarding())
                    .thenApply(res -> res.statusCode() == 204)
                    .exceptionally(e -> false)
                    .thenApply(ok -> {
                        if (!ok) {
                            log.warn("sync server was not told that board {} is gone; its users hear at their next change", boardId);
                        }
                        return ok;
                    });
        } catch (RuntimeException e) {
            log.warn("sync server address is not usable ({}); board {} deletion was not announced", e.getMessage(), boardId);
            return CompletableFuture.completedFuture(false);
        }
    }
}
