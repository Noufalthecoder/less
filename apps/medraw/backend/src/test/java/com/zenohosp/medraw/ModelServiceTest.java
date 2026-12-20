package com.zenohosp.medraw;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.zenohosp.medraw.api.Dtos.ModelDto;
import com.zenohosp.medraw.domain.UserRole;
import com.zenohosp.medraw.integration.auth.AuthPrincipal;
import com.zenohosp.medraw.security.ApiException;
import com.zenohosp.medraw.service.ModelService;
import com.zenohosp.medraw.tenant.TenantContext;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;
import com.zenohosp.medraw.integration.storage.BlobStorage;

@IntegrationTest
class ModelServiceTest {

    static final AuthPrincipal A = new AuthPrincipal(Fixtures.A_CONSULTANT, Fixtures.ORG_A, UserRole.consultant, "Dr. Ananya Rao");
    static final AuthPrincipal B = new AuthPrincipal(Fixtures.B_CONSULTANT, Fixtures.ORG_B, UserRole.consultant, "Dr. Suresh Kumar");

    @Autowired
    ModelService models;
    @Autowired
    BlobStorage blobs;
    @Autowired
    Environment env;
    @Autowired
    JdbcTemplate jdbc;
    @Autowired
    TransactionTemplate tx;

    /** Smallest valid binary glTF: 12-byte header + one JSON chunk. The marker makes each file unique. */
    static byte[] glb(String marker) {
        String json = "{\"asset\":{\"version\":\"2.0\",\"generator\":\"" + marker + "\"}}";
        byte[] body = json.getBytes(StandardCharsets.UTF_8);
        int padded = (body.length + 3) & ~3;
        ByteBuffer buf = ByteBuffer.allocate(12 + 8 + padded).order(ByteOrder.LITTLE_ENDIAN);
        buf.putInt(0x46546C67).putInt(2).putInt(12 + 8 + padded);
        buf.putInt(padded).putInt(0x4E4F534A).put(body);
        while (buf.hasRemaining()) {
            buf.put((byte) ' ');
        }
        return buf.array();
    }

    @Test
    void storesAModelOncePerHospitalAndServesTheSameBytes() throws Exception {
        byte[] file = glb("once-" + UUID.randomUUID());
        ModelDto first = TenantContext.callAs(Fixtures.ORG_A, () -> models.upload(A, "Heart.glb", null, file));
        ModelDto again = TenantContext.callAs(Fixtures.ORG_A, () -> models.upload(A, "copy.glb", "Other name", file));
        assertThat(again.id()).isEqualTo(first.id());
        assertThat(first.title()).isEqualTo("Heart");
        byte[] served = TenantContext.callAs(Fixtures.ORG_A, () -> {
            try (var in = models.content(first.id()).stream()) {
                return in.readAllBytes();
            } catch (java.io.IOException e) {
                throw new IllegalStateException(e);
            }
        });
        assertThat(served).isEqualTo(file);
        assertThat(TenantContext.callAs(Fixtures.ORG_A, () -> models.list(A))).extracting(ModelDto::id).contains(first.id());
    }

    @Test
    void anotherHospitalCannotSeeOrDownloadTheModel() {
        byte[] file = glb("private-" + UUID.randomUUID());
        ModelDto mine = TenantContext.callAs(Fixtures.ORG_A, () -> models.upload(A, "a.glb", null, file));
        assertThat(TenantContext.callAs(Fixtures.ORG_B, () -> models.list(B))).extracting(ModelDto::id).doesNotContain(mine.id());
        assertThatThrownBy(() -> TenantContext.callAs(Fixtures.ORG_B, () -> models.content(mine.id())))
                .isInstanceOf(ApiException.class).hasMessageContaining("not found");
        ModelDto theirs = TenantContext.callAs(Fixtures.ORG_B, () -> models.upload(B, "a.glb", null, file));
        assertThat(theirs.id()).isNotEqualTo(mine.id());
    }

    @Test
    void rejectsFilesThatAreNotGlb() {
        byte[] good = glb("x");
        byte[] wrongLength = good.clone();
        wrongLength[8]++;
        byte[] wrongVersion = good.clone();
        wrongVersion[4] = 1;
        for (byte[] bad : List.of("hello world, definitely not a model".getBytes(StandardCharsets.UTF_8), new byte[4],
                wrongLength, wrongVersion)) {
            assertThatThrownBy(() -> TenantContext.callAs(Fixtures.ORG_A, () -> models.upload(A, "bad.glb", null, bad)))
                    .isInstanceOf(ApiException.class);
        }
    }

    @Test
    void concurrentUploadsOfTheSameFileCreateOneRow() throws Exception {
        byte[] file = glb("race-" + UUID.randomUUID());
        ExecutorService pool = Executors.newFixedThreadPool(8);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<UUID>> results = new ArrayList<>();
        for (int i = 0; i < 8; i++) {
            results.add(pool.submit(() -> {
                go.await();
                return TenantContext.callAs(Fixtures.ORG_A, () -> models.upload(A, "race.glb", null, file).id());
            }));
        }
        go.countDown();
        Set<UUID> ids = new HashSet<>();
        for (Future<UUID> f : results) {
            ids.add(f.get());
        }
        pool.shutdown();
        assertThat(ids).hasSize(1);
    }

    @Test
    void sharedLibraryModelsAreVisibleToEveryHospitalButOnlyThePlatformCanPublishThem() throws Exception {
        byte[] file = glb("library-" + UUID.randomUUID());
        String sha = blobs.put(file);
        UUID id = UUID.randomUUID();
        // Published out of band by the platform owner, never through the app role.
        try (var owner = java.sql.DriverManager.getConnection(env.getProperty("spring.datasource.url"),
                env.getProperty("spring.flyway.user"), env.getProperty("spring.flyway.password"));
                var ps = owner.prepareStatement("""
                        insert into assets (id, org_id, kind, mime, byte_size, sha256, storage_key, in_library, title,
                          contains_phi, license, attribution, source_url, category, keywords, meta)
                        values (?, null, 'model3d', 'model/gltf-binary', ?, decode(?, 'hex'), ?, true, 'Heart', false,
                          'CC BY 4.0', 'BodyParts3D, (c) DBCLS', 'https://example.org', 'Cardiovascular',
                          '{"en":["heart","cardiac"],"ta":["இதயம்"]}'::jsonb, '{"parts":83}'::jsonb)
                        """)) {
            ps.setObject(1, id);
            ps.setLong(2, file.length);
            ps.setString(3, sha);
            ps.setString(4, "library/" + sha);
            ps.executeUpdate();
        }
        for (var who : List.of(A, B)) {
            ModelDto seen = TenantContext.callAs(who.orgId(), () -> models.list(who)).stream()
                    .filter(m -> m.id().equals(id)).findFirst().orElseThrow();
            assertThat(seen.source()).isEqualTo("library");
            assertThat(seen.license()).isEqualTo("CC BY 4.0");
            assertThat(seen.attribution()).contains("BodyParts3D");
            assertThat(seen.category()).isEqualTo("Cardiovascular");
            assertThat(seen.parts()).isEqualTo(83);
            assertThat(seen.keywords()).contains("heart", "இதயம்");
            byte[] served = TenantContext.callAs(who.orgId(), () -> {
                try (var in = models.content(id).stream()) {
                    return in.readAllBytes();
                } catch (java.io.IOException e) {
                    throw new IllegalStateException(e);
                }
            });
            assertThat(served).isEqualTo(file);
        }
        assertThatThrownBy(() -> TenantContext.callAs(Fixtures.ORG_A, () -> tx.execute(s -> jdbc.update(
                "insert into assets (org_id, kind, mime, byte_size, sha256, storage_key, in_library, contains_phi, license, attribution) "
                        + "values (null, 'model3d', 'model/gltf-binary', 1, decode('aa', 'hex'), 'x', true, false, 'x', 'x')"))))
                .hasStackTraceContaining("row-level security");
        try (var owner = java.sql.DriverManager.getConnection(env.getProperty("spring.datasource.url"),
                env.getProperty("spring.flyway.user"), env.getProperty("spring.flyway.password"));
                var st = owner.createStatement()) {
            assertThatThrownBy(() -> st.executeUpdate(
                    "insert into assets (org_id, kind, mime, byte_size, sha256, storage_key, in_library, contains_phi) "
                            + "values (null, 'model3d', 'model/gltf-binary', 1, decode('bb', 'hex'), 'y', true, false)"))
                    .hasMessageContaining("assets_library_needs_license");
        }
    }
}
