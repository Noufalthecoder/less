package com.zenohosp.medraw.integration.export;

import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/** TODO live: headless-browser renderer, only if client-side export proves insufficient. */
@Component
@Profile("live")
public class HeadlessExportRenderer implements ExportRenderer {

    @Override
    public boolean rendersOnServer() {
        return false;
    }

    @Override
    public byte[] renderPdf(UUID boardId) {
        throw new UnsupportedOperationException("server renderer not configured yet");
    }
}
