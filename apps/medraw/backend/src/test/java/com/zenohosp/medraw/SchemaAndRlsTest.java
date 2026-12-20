package com.zenohosp.medraw;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.zenohosp.medraw.domain.Board;
import com.zenohosp.medraw.repo.BoardRepository;
import com.zenohosp.medraw.tenant.TenantContext;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.Statement;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;

@IntegrationTest
class SchemaAndRlsTest {

    @Autowired
    JdbcTemplate jdbc;
    @Autowired
    TransactionTemplate tx;
    @Autowired
    BoardRepository boards;
    @Autowired
    Environment env;

    @AfterEach
    void clear() {
        TenantContext.clear();
    }

    @Test
    void appRunsAsNonOwnerRoleWithoutRlsBypass() {
        String user = jdbc.queryForObject("select current_user", String.class);
        Boolean bypass = jdbc.queryForObject("select rolbypassrls or rolsuper from pg_roles where rolname = current_user", Boolean.class);
        assertThat(user).isEqualTo("medraw_app");
        assertThat(bypass).isFalse();
    }

    @Test
    void flywayAppliedAllMigrations() {
        Integer applied = TenantContext.callAs(Fixtures.ORG_A, () -> tx.execute(s ->
                jdbc.queryForObject("select count(*) from flyway_schema_history where success", Integer.class)));
        assertThat(applied).isGreaterThanOrEqualTo(4);
    }

    @Test
    void orgACannotSeeOrInsertOrgBRows() {
        UUID boardB = TenantContext.callAs(Fixtures.ORG_B, () -> tx.execute(s -> {
            Board b = new Board();
            b.setOrgId(Fixtures.ORG_B);
            b.setTitle("org B board");
            b.setCreatedBy(Fixtures.B_CONSULTANT);
            return boards.saveAndFlush(b).getId();
        }));

        Long seenByA = TenantContext.callAs(Fixtures.ORG_A, () -> tx.execute(s ->
                jdbc.queryForObject("select count(*) from boards where id = ?", Long.class, boardB)));
        Long usersOfBSeenByA = TenantContext.callAs(Fixtures.ORG_A, () -> tx.execute(s ->
                jdbc.queryForObject("select count(*) from users where org_id = ?", Long.class, Fixtures.ORG_B)));
        assertThat(seenByA).isZero();
        assertThat(usersOfBSeenByA).isZero();

        assertThatThrownBy(() -> TenantContext.callAs(Fixtures.ORG_A, () -> tx.execute(s ->
                jdbc.update("insert into boards (org_id, title, created_by) values (?, 'sneaky', ?)",
                        Fixtures.ORG_B, Fixtures.B_CONSULTANT))))
                .hasStackTraceContaining("row-level security");
    }

    @Test
    void withoutTenantTenantTablesFailClosed() {
        assertThatThrownBy(() -> tx.execute(s -> jdbc.queryForObject("select count(*) from boards", Long.class)))
                .hasStackTraceContaining("uuid");
    }

    @Test
    void auditLogRejectsUpdateAndDeleteForAppAndOwner() throws Exception {
        TenantContext.callAs(Fixtures.ORG_A, () -> tx.execute(s -> jdbc.update(
                "insert into audit_log (org_id, actor_user_id, action) values (?, ?, 'test.event')",
                Fixtures.ORG_A, Fixtures.A_CONSULTANT)));
        assertThatThrownBy(() -> TenantContext.callAs(Fixtures.ORG_A, () -> tx.execute(s ->
                jdbc.update("update audit_log set action = 'changed'"))))
                .hasStackTraceContaining("permission denied");
        assertThatThrownBy(() -> TenantContext.callAs(Fixtures.ORG_A, () -> tx.execute(s ->
                jdbc.update("delete from audit_log"))))
                .hasStackTraceContaining("permission denied");
        try (Connection owner = DriverManager.getConnection(env.getProperty("spring.datasource.url"),
                env.getProperty("spring.flyway.user"), env.getProperty("spring.flyway.password"));
                Statement st = owner.createStatement()) {
            assertThatThrownBy(() -> st.executeUpdate("update audit_log set action = 'changed'"))
                    .hasMessageContaining("append-only");
            assertThatThrownBy(() -> st.executeUpdate("delete from audit_log"))
                    .hasMessageContaining("append-only");
        }
    }
}
