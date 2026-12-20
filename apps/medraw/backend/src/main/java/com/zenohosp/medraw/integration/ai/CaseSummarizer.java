package com.zenohosp.medraw.integration.ai;

import java.util.Optional;
import java.util.UUID;

/** AI summary of a case discussion (UC-32, later): self-hosted model. Interface only for now. */
public interface CaseSummarizer {

    Optional<String> summarize(UUID boardId);
}
