package com.zenohosp.medraw;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.zenohosp.medraw.domain.UserRole;
import com.zenohosp.medraw.integration.auth.AuthPrincipal;
import com.zenohosp.medraw.repo.BoardRepository;
import com.zenohosp.medraw.security.ApiException;
import com.zenohosp.medraw.service.BoardService;
import com.zenohosp.medraw.tenant.TenantContext;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionTemplate;

@IntegrationTest
class BoardServiceTest {

    static final AuthPrincipal OWNER = new AuthPrincipal(Fixtures.A_CONSULTANT, Fixtures.ORG_A, UserRole.consultant, "Dr. Ananya Rao");
    static final AuthPrincipal OTHER = new AuthPrincipal(Fixtures.A_RESIDENT, Fixtures.ORG_A, UserRole.resident, "Dr. Vikram Iyer");

    @Autowired
    BoardService boards;
    @Autowired
    BoardRepository repo;
    @Autowired
    TransactionTemplate tx;

    @Test
    void renameKeepsTheBoardAndOnlyOwnerCanDelete() {
        UUID id = TenantContext.callAs(Fixtures.ORG_A, () -> boards.create(OWNER, "first", null).id());
        String renamed = TenantContext.callAs(Fixtures.ORG_A, () -> boards.rename(OTHER, id, "  second  ").title());
        assertThat(renamed).isEqualTo("second");
        assertThatThrownBy(() -> TenantContext.callAs(Fixtures.ORG_A, () -> {
            boards.softDelete(OTHER, id);
            return null;
        })).isInstanceOf(ApiException.class);
        TenantContext.callAs(Fixtures.ORG_A, () -> {
            boards.softDelete(OWNER, id);
            return null;
        });
        assertThatThrownBy(() -> TenantContext.callAs(Fixtures.ORG_A, () -> boards.rename(OWNER, id, "third")))
                .hasMessageContaining("not found");
    }

    @Test
    void aStaleRenameCannotUndoADelete() {
        UUID id = TenantContext.callAs(Fixtures.ORG_A, () -> boards.create(OWNER, "doomed", null).id());
        Integer renamedRows = TenantContext.callAs(Fixtures.ORG_A, () -> tx.execute(s -> {
            repo.softDeleteIfLive(id);
            return repo.renameIfLive(id, "resurrected");
        }));
        assertThat(renamedRows).isZero();
        Boolean stillDeleted = TenantContext.callAs(Fixtures.ORG_A,
                () -> tx.execute(s -> repo.findById(id).orElseThrow().getDeletedAt() != null));
        assertThat(stillDeleted).isTrue();
    }

    @Test
    void caseBoardIsLinkedOnceEvenWhenCreatedTwice() {
        var one = TenantContext.callAs(Fixtures.ORG_A, () -> boards.create(OWNER, "a", "zgh-c-2002"));
        var two = TenantContext.callAs(Fixtures.ORG_A, () -> boards.create(OTHER, "b", "zgh-c-2002"));
        assertThat(one.caseRef()).isEqualTo("zgh-c-2002");
        assertThat(TenantContext.callAs(Fixtures.ORG_A, () -> boards.listForCase(OWNER, "zgh-c-2002")))
                .extracting(b -> b.id()).contains(one.id(), two.id());
    }
}
