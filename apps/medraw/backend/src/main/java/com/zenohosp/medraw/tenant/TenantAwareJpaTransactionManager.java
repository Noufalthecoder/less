package com.zenohosp.medraw.tenant;

import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import java.sql.PreparedStatement;
import java.util.UUID;
import org.hibernate.Session;
import org.springframework.orm.jpa.EntityManagerHolder;
import org.springframework.orm.jpa.JpaTransactionManager;
import org.springframework.transaction.CannotCreateTransactionException;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * The single place that binds row-level security: every new transaction runs
 * set_config('app.org_id', tenant, true), which Postgres resets at commit/rollback.
 * Without a tenant the setting is empty, so tenant tables fail closed.
 */
public class TenantAwareJpaTransactionManager extends JpaTransactionManager {

    private static final String SET_TENANT = "select set_config('app.org_id', ?, true)";

    public TenantAwareJpaTransactionManager(EntityManagerFactory emf) {
        super(emf);
    }

    @Override
    protected void doBegin(Object transaction, TransactionDefinition definition) {
        super.doBegin(transaction, definition);
        UUID org = TenantContext.current();
        EntityManagerHolder holder =
                (EntityManagerHolder) TransactionSynchronizationManager.getResource(obtainEntityManagerFactory());
        if (holder == null) {
            throw new CannotCreateTransactionException("no EntityManager bound after begin");
        }
        EntityManager em = holder.getEntityManager();
        try {
            em.unwrap(Session.class).doWork(connection -> {
                try (PreparedStatement ps = connection.prepareStatement(SET_TENANT)) {
                    ps.setString(1, org == null ? "" : org.toString());
                    ps.execute();
                }
            });
        } catch (RuntimeException ex) {
            try {
                em.getTransaction().rollback();
            } catch (RuntimeException ignored) {
                // already failing; cleanup below releases the connection
            }
            doCleanupAfterCompletion(transaction);
            throw new CannotCreateTransactionException("could not bind tenant to transaction", ex);
        }
    }
}
