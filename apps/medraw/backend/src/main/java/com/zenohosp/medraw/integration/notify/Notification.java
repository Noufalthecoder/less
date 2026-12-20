package com.zenohosp.medraw.integration.notify;

import com.zenohosp.medraw.domain.NotifyChannel;
import java.util.UUID;

public record Notification(NotifyChannel channel, String recipient, String subject, String body, UUID boardId) {
}
