package com.zenohosp.medraw.service;

import com.zenohosp.medraw.domain.AuditEntry;
import com.zenohosp.medraw.repo.AuditEntryRepository;
import com.zenohosp.medraw.tenant.TenantContext;
import jakarta.servlet.http.HttpServletRequest;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/** Inserts into the append-only audit_log inside the caller's transaction. */
@Service
public class AuditService {

    private final AuditEntryRepository repo;

    public AuditService(AuditEntryRepository repo) {
        this.repo = repo;
    }

    @Transactional
    public void record(UUID actorUserId, String action, UUID boardId, String targetType, String targetId,
            Map<String, Object> details) {
        AuditEntry e = new AuditEntry();
        e.setOrgId(TenantContext.require());
        e.setActorUserId(actorUserId);
        e.setAction(action);
        e.setBoardId(boardId);
        e.setTargetType(targetType);
        e.setTargetId(targetId);
        e.setDetails(details == null ? Map.of() : details);
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
            HttpServletRequest req = attrs.getRequest();
            e.setIp(parseIp(req.getHeader("X-Client-Ip") != null && req.getRequestURI().startsWith("/internal/")
                    ? req.getHeader("X-Client-Ip") : req.getRemoteAddr()));
            String ua = req.getHeader("User-Agent");
            e.setUserAgent(ua == null ? null : ua.substring(0, Math.min(ua.length(), 400)));
        }
        repo.save(e);
    }

    private static InetAddress parseIp(String ip) {
        if (ip == null || !ip.matches("[0-9a-fA-F:.]{2,45}")) {
            return null;
        }
        try {
            return InetAddress.getByName(ip);
        } catch (UnknownHostException e) {
            return null;
        }
    }
}
