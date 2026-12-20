package com.zenohosp.medraw.integration.export;

import java.util.UUID;

/** PNG/PDF rendering. Local: done in the browser (pdf-lib); live: optional headless renderer on the server. */
public interface ExportRenderer {

    boolean rendersOnServer();

    byte[] renderPdf(UUID boardId);
}
