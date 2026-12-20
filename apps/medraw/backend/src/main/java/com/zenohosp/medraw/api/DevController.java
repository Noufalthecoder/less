package com.zenohosp.medraw.api;

import com.zenohosp.medraw.domain.NotificationOutbox;
import com.zenohosp.medraw.repo.NotificationOutboxRepository;
import com.zenohosp.medraw.security.CurrentUser;
import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Local-only developer views of mocked services. */
@RestController
@Profile("!live")
@RequestMapping("/api/dev")
public class DevController {

    private final NotificationOutboxRepository outbox;

    public DevController(NotificationOutboxRepository outbox) {
        this.outbox = outbox;
    }

    @GetMapping("/outbox")
    @Transactional(readOnly = true)
    public List<NotificationOutbox> outbox() {
        CurrentUser.get();
        return outbox.findTop100ByOrderByCreatedAtDesc();
    }
}
