package com.zenohosp.medraw.tenant;

import java.util.UUID;
import java.util.function.Supplier;

/** Current hospital (org) for this thread; read once per transaction by TenantAwareJpaTransactionManager. */
public final class TenantContext {

    private static final ThreadLocal<UUID> CURRENT = new ThreadLocal<>();

    private TenantContext() {
    }

    public static UUID current() {
        return CURRENT.get();
    }

    public static UUID require() {
        UUID org = CURRENT.get();
        if (org == null) {
            throw new IllegalStateException("no tenant bound to this thread");
        }
        return org;
    }

    public static void set(UUID orgId) {
        if (orgId == null) {
            CURRENT.remove();
        } else {
            CURRENT.set(orgId);
        }
    }

    public static void clear() {
        CURRENT.remove();
    }

    /** Runs work with the given tenant bound, restoring the previous one afterwards. */
    public static <T> T callAs(UUID orgId, Supplier<T> work) {
        UUID previous = CURRENT.get();
        set(orgId);
        try {
            return work.get();
        } finally {
            set(previous);
        }
    }
}
