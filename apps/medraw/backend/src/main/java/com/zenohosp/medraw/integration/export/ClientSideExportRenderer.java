package com.zenohosp.medraw.integration.export;

import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("!live")
public class ClientSideExportRenderer implements ExportRenderer {

    @Override
    public boolean rendersOnServer() {
        return false;
    }

    @Override
    public byte[] renderPdf(UUID boardId) {
        throw new UnsupportedOperationException("exports are rendered in the browser locally");
    }
}
