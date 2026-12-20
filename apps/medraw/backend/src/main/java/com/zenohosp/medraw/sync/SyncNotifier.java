package com.zenohosp.medraw.sync;

import java.util.UUID;
import java.util.concurrent.CompletableFuture;

/** Messages from the backend to the sync server about things it cannot see for itself. */
public interface SyncNotifier {

    /** A board was deleted: everyone connected to it should be told now. Completes true once acknowledged; never fails. */
    CompletableFuture<Boolean> boardGone(UUID boardId);
}
