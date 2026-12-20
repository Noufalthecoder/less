package com.zenohosp.medraw.integration.transport;

import java.util.List;

/** Transports offered to clients. Local: WebSocket only; live adds HTTPS long-poll for strict hospital proxies (N3). */
public interface RealtimeTransportConfig {

    List<String> transports();
}
