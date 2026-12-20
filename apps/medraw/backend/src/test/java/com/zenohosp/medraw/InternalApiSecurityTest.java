package com.zenohosp.medraw;

import static org.assertj.core.api.Assertions.assertThat;

import com.zenohosp.medraw.integration.auth.IdentityProvider;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.web.server.LocalServerPort;

/** Real HTTP against embedded Tomcat: the internal API must need the secret on every spelling of its path. */
@IntegrationTest
class InternalApiSecurityTest {

    @LocalServerPort
    int port;
    @Value("${medraw.internal-secret}")
    String secret;
    @Autowired
    IdentityProvider identity;

    private final HttpClient http = HttpClient.newHttpClient();
    private final String board = UUID.randomUUID().toString();

    private int get(String path, String... headers) throws Exception {
        HttpRequest.Builder b = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).GET();
        for (int i = 0; i < headers.length; i += 2) {
            b.header(headers[i], headers[i + 1]);
        }
        return http.send(b.build(), HttpResponse.BodyHandlers.discarding()).statusCode();
    }

    @Test
    void internalApiIsClosedWithoutTheSecretOnPlainAndEncodedPaths() throws Exception {
        String org = Fixtures.ORG_A.toString();
        for (String prefix : new String[] {"/internal", "/%69nternal", "/internal/.", "//internal"}) {
            int status = get(prefix + "/sync/boards/" + board + "/state", "X-Org-Id", org);
            assertThat(status).as(prefix).isIn(400, 401, 403, 404);
            assertThat(status).as(prefix + " must not reach the controller as an authorised call").isNotEqualTo(200);
        }
        assertThat(get("/%69nternal/sync/boards/" + board + "/state", "X-Org-Id", org)).isEqualTo(401);
    }

    @Test
    void aSignedInUserCannotUseTheInternalApi() throws Exception {
        var guest = identity.guestLogin(null, "Probe");
        String bearer = "Bearer " + guest.tokens().accessToken();
        assertThat(get("/internal/sync/boards/" + board + "/state", "Authorization", bearer)).isEqualTo(403);
        assertThat(get("/%69nternal/sync/boards/" + board + "/state", "Authorization", bearer)).isEqualTo(403);
    }

    @Test
    void wrongSecretIsRefusedAndRightSecretReachesTheController() throws Exception {
        String org = Fixtures.ORG_A.toString();
        assertThat(get("/internal/sync/boards/" + board + "/state", "X-Internal-Secret", "nope", "X-Org-Id", org)).isEqualTo(403);
        assertThat(get("/internal/sync/boards/" + board + "/state", "X-Internal-Secret", secret, "X-Org-Id", org)).isEqualTo(404);
        assertThat(get("/internal/sync/boards/" + board + "/state", "X-Internal-Secret", secret)).isEqualTo(400);
    }

    @Test
    void theSecretDoesNotOpenTheUserApi() throws Exception {
        assertThat(get("/api/me", "X-Internal-Secret", secret)).isEqualTo(401);
    }

    @Test
    void oversizedJsonIsRefusedBeforeItIsRead() throws Exception {
        String huge = "{\"refreshToken\":\"" + "x".repeat(200_000) + "\"}";
        HttpRequest big = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/auth/refresh"))
                .header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(huge)).build();
        assertThat(http.send(big, HttpResponse.BodyHandlers.discarding()).statusCode()).isEqualTo(413);
        HttpRequest longToken = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/auth/refresh"))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"refreshToken\":\"" + "x".repeat(5_000) + "\"}")).build();
        assertThat(http.send(longToken, HttpResponse.BodyHandlers.discarding()).statusCode()).isEqualTo(400);
    }

    @Test
    void syncWritesTravelAsRawBytesAndAreSizeChecked() throws Exception {
        String org = Fixtures.ORG_A.toString();
        HttpRequest append = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/internal/sync/boards/" + board + "/updates"))
                .header("X-Internal-Secret", secret).header("X-Org-Id", org).header("Content-Type", "application/octet-stream")
                .POST(HttpRequest.BodyPublishers.ofByteArray(new byte[] {1, 2, 3})).build();
        assertThat(http.send(append, HttpResponse.BodyHandlers.discarding()).statusCode()).isEqualTo(404);
        HttpRequest empty = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/internal/sync/boards/" + board + "/updates"))
                .header("X-Internal-Secret", secret).header("X-Org-Id", org).header("Content-Type", "application/octet-stream")
                .POST(HttpRequest.BodyPublishers.ofByteArray(new byte[0])).build();
        assertThat(http.send(empty, HttpResponse.BodyHandlers.discarding()).statusCode()).isIn(400, 413);
    }
}
