package com.zenohosp.medraw.integration.notify;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/** TODO live: deliver through the hospital SMTP / SMS / WhatsApp gateway. */
@Component
@Profile("live")
public class GatewayNotifier implements Notifier {

    @Override
    public void send(Notification notification) {
        throw new UnsupportedOperationException("notification gateway not configured yet");
    }
}
