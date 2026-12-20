package com.zenohosp.medraw;

import static org.assertj.core.api.Assertions.assertThat;

import com.sun.net.httpserver.HttpServer;
import com.zenohosp.medraw.sync.HttpSyncNotifier;
import java.net.InetSocketAddress;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;

class HttpSyncNotifierTest {

    @Test
    void announcesADeletedBoardWithTheSecretAndNeverFails() throws Exception {
        List<String> seen = new CopyOnWriteArrayList<>();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", ex -> {
            seen.add(ex.getRequestMethod() + " " + ex.getRequestURI().getPath() + " " + ex.getRequestHeaders().getFirst("X-Internal-Secret")
                    + " upgrade=" + ex.getRequestHeaders().containsKey("Upgrade"));
            ex.sendResponseHeaders("right-secret-123456".equals(ex.getRequestHeaders().getFirst("X-Internal-Secret")) ? 204 : 404, -1);
            ex.close();
        });
        server.start();
        String url = "http://127.0.0.1:" + server.getAddress().getPort();
        UUID board = UUID.randomUUID();
        try {
            assertThat(new HttpSyncNotifier(url + "/", "right-secret-123456").boardGone(board).get(5, TimeUnit.SECONDS)).isTrue();
            assertThat(seen).containsExactly("POST /internal/boards/" + board + "/gone right-secret-123456 upgrade=false");
            assertThat(new HttpSyncNotifier(url, "wrong-secret-1234567").boardGone(board).get(5, TimeUnit.SECONDS)).isFalse();
        } finally {
            server.stop(0);
        }
        // Sync server down, switched off, or a broken address: the caller just gets "not announced".
        assertThat(new HttpSyncNotifier(url, "right-secret-123456").boardGone(board).get(5, TimeUnit.SECONDS)).isFalse();
        assertThat(new HttpSyncNotifier("", "right-secret-123456").boardGone(board).get(5, TimeUnit.SECONDS)).isFalse();
        assertThat(new HttpSyncNotifier("not a url", "right-secret-123456").boardGone(board).get(5, TimeUnit.SECONDS)).isFalse();
    }
}
