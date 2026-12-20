package com.zenohosp.medraw.integration.notify;

/** @mentions and patient links. Local: outbox table shown at /dev/outbox; live: hospital SMTP/SMS gateway. */
public interface Notifier {

    void send(Notification notification);
}
