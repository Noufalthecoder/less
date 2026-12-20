package com.zenohosp.medraw.integration.turn;

import java.util.List;

/** ICE servers for in-board voice/video (UC-31, later): self-hosted coturn. Interface only for now. */
public interface TurnConfig {

    List<String> iceServers();
}
