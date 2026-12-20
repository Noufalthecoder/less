package com.zenohosp.medraw.integration.transport;

import java.util.List;
import org.springframework.stereotype.Component;

@Component
public class WebSocketOnlyTransportConfig implements RealtimeTransportConfig {

    @Override
    public List<String> transports() {
        return List.of("websocket");
    }
}
