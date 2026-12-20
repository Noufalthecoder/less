package com.zenohosp.medraw.integration.notify;

import com.zenohosp.medraw.domain.NotificationOutbox;
import com.zenohosp.medraw.repo.NotificationOutboxRepository;
import com.zenohosp.medraw.tenant.TenantContext;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Profile("!live")
public class OutboxNotifier implements Notifier {

    private final NotificationOutboxRepository outbox;

    public OutboxNotifier(NotificationOutboxRepository outbox) {
        this.outbox = outbox;
    }

    @Override
    @Transactional
    public void send(Notification n) {
        NotificationOutbox row = new NotificationOutbox();
        row.setOrgId(TenantContext.require());
        row.setChannel(n.channel());
        row.setRecipient(n.recipient());
        row.setSubject(n.subject());
        row.setBody(n.body());
        row.setBoardId(n.boardId());
        outbox.save(row);
    }
}
