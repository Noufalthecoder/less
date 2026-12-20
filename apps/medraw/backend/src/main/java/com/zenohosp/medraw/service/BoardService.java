package com.zenohosp.medraw.service;

import com.zenohosp.medraw.api.Dtos.BoardDetailDto;
import com.zenohosp.medraw.api.Dtos.BoardDto;
import com.zenohosp.medraw.domain.Board;
import com.zenohosp.medraw.domain.BoardAccess;
import com.zenohosp.medraw.domain.BoardMember;
import com.zenohosp.medraw.domain.ClinicalCase;
import com.zenohosp.medraw.domain.Org;
import com.zenohosp.medraw.integration.auth.AuthPrincipal;
import com.zenohosp.medraw.integration.hms.HmsCase;
import com.zenohosp.medraw.integration.hms.HmsClient;
import com.zenohosp.medraw.integration.hms.HmsPatient;
import com.zenohosp.medraw.repo.BoardRepository;
import com.zenohosp.medraw.repo.ClinicalCaseRepository;
import com.zenohosp.medraw.repo.OrgRepository;
import com.zenohosp.medraw.security.ApiException;
import jakarta.persistence.EntityManager;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BoardService {

    private final BoardRepository boards;
    private final ClinicalCaseRepository cases;
    private final OrgRepository orgs;
    private final HmsClient hms;
    private final BoardAccessService access;
    private final AuditService audit;
    private final EntityManager em;
    private final Map<UUID, String> tenantRefs = new java.util.concurrent.ConcurrentHashMap<>();

    public BoardService(BoardRepository boards, ClinicalCaseRepository cases, OrgRepository orgs, HmsClient hms,
            BoardAccessService access, AuditService audit, EntityManager em) {
        this.boards = boards;
        this.cases = cases;
        this.orgs = orgs;
        this.hms = hms;
        this.access = access;
        this.audit = audit;
        this.em = em;
    }

    @Transactional
    public BoardDto create(AuthPrincipal user, String title, String caseRef) {
        UUID caseId = null;
        String caseTitle = null;
        if (caseRef != null && !caseRef.isBlank()) {
            HmsCase hc = hms.findCase(tenantRef(user), caseRef)
                    .orElseThrow(() -> ApiException.notFound("case"));
            cases.insertIfAbsent(user.orgId(), hc.caseRef(), hc.patientRef(), hc.title(), user.userId());
            ClinicalCase cc = cases.findByHmsCaseRef(hc.caseRef()).orElseThrow(() -> ApiException.notFound("case"));
            caseId = cc.getId();
            caseTitle = cc.getTitle();
        }
        Board b = new Board();
        b.setOrgId(user.orgId());
        b.setCaseId(caseId);
        b.setTitle(title.trim());
        b.setCreatedBy(user.userId());
        boards.saveAndFlush(b);
        BoardMember owner = new BoardMember();
        owner.setBoardId(b.getId());
        owner.setUserId(user.userId());
        owner.setOrgId(user.orgId());
        owner.setAccess(BoardAccess.owner);
        owner.setAddedBy(user.userId());
        em.persist(owner);
        audit.record(user.userId(), "board.create", b.getId(), "board", b.getId().toString(),
                caseRef == null ? Map.of() : Map.of("caseRef", caseRef));
        em.flush();
        em.refresh(b);
        return toDto(b, caseRef, caseTitle);
    }

    @Transactional
    public BoardDetailDto open(AuthPrincipal user, UUID boardId) {
        Board b = boards.findByIdAndDeletedAtIsNull(boardId).orElseThrow(() -> ApiException.notFound("board"));
        BoardAccess level = access.resolve(b, user).orElseThrow(ApiException::forbidden);
        audit.record(user.userId(), "board.view", b.getId(), "board", b.getId().toString(), Map.of());
        if (b.getCaseId() == null) {
            return new BoardDetailDto(toDto(b, null, null), level, null, null, null);
        }
        ClinicalCase cc = cases.findById(b.getCaseId()).orElseThrow(() -> ApiException.notFound("case"));
        String tenant = tenantRef(user);
        HmsCase hc = hms.findCase(tenant, cc.getHmsCaseRef()).orElse(null);
        String patientName = hms.findPatient(tenant, cc.getHmsPatientRef()).map(HmsPatient::displayName).orElse(null);
        return new BoardDetailDto(toDto(b, cc.getHmsCaseRef(), cc.getTitle()), level, patientName,
                hc == null ? null : hc.ward(), hc == null ? null : hc.bed());
    }

    @Transactional(readOnly = true)
    public List<BoardDto> listForCase(AuthPrincipal user, String caseRef) {
        return cases.findByHmsCaseRef(caseRef)
                .map(cc -> boards.findTop200ByCaseIdAndDeletedAtIsNullOrderByUpdatedAtDesc(cc.getId()).stream()
                        .map(b -> toDto(b, cc.getHmsCaseRef(), cc.getTitle())).toList())
                .orElse(List.of());
    }

    @Transactional(readOnly = true)
    public List<BoardDto> listTeaching(AuthPrincipal user) {
        return boards.findTop200ByCaseIdIsNullAndDeletedAtIsNullOrderByUpdatedAtDesc().stream()
                .map(b -> toDto(b, null, null)).toList();
    }

    @Transactional(readOnly = true)
    public List<BoardDto> listRecent(AuthPrincipal user) {
        List<Board> live = boards.findTop50ByDeletedAtIsNullOrderByUpdatedAtDesc();
        Map<UUID, ClinicalCase> byId = cases.findAllByIdIn(live.stream().map(Board::getCaseId)
                .filter(java.util.Objects::nonNull).collect(Collectors.toSet())).stream()
                .collect(Collectors.toMap(ClinicalCase::getId, Function.identity()));
        return live.stream().map(b -> {
            ClinicalCase cc = b.getCaseId() == null ? null : byId.get(b.getCaseId());
            return toDto(b, cc == null ? null : cc.getHmsCaseRef(), cc == null ? null : cc.getTitle());
        }).toList();
    }

    @Transactional
    public BoardDto rename(AuthPrincipal user, UUID boardId, String title) {
        Board b = boards.findByIdAndDeletedAtIsNull(boardId).orElseThrow(() -> ApiException.notFound("board"));
        BoardAccess level = access.resolve(b, user).orElseThrow(ApiException::forbidden);
        if (!level.canEdit()) {
            throw ApiException.forbidden();
        }
        String old = b.getTitle();
        audit.record(user.userId(), "board.rename", b.getId(), "board", b.getId().toString(), Map.of("from", old));
        if (boards.renameIfLive(boardId, title.trim()) == 0) {
            throw ApiException.notFound("board");
        }
        Board fresh = boards.findByIdAndDeletedAtIsNull(boardId).orElseThrow(() -> ApiException.notFound("board"));
        return toDto(fresh, null, null);
    }

    @Transactional
    public void softDelete(AuthPrincipal user, UUID boardId) {
        Board b = boards.findByIdAndDeletedAtIsNull(boardId).orElseThrow(() -> ApiException.notFound("board"));
        BoardAccess level = access.resolve(b, user).orElseThrow(ApiException::forbidden);
        if (level != BoardAccess.owner) {
            throw ApiException.forbidden();
        }
        audit.record(user.userId(), "board.delete", b.getId(), "board", b.getId().toString(), Map.of());
        boards.softDeleteIfLive(boardId);
    }

    /** A hospital's HMS reference never changes, so it is looked up once instead of on every request. */
    public String tenantRef(AuthPrincipal user) {
        String cached = tenantRefs.get(user.orgId());
        if (cached != null) {
            return cached;
        }
        String ref = orgs.findById(user.orgId()).map(Org::getHmsTenantRef).orElseThrow(() -> ApiException.notFound("hospital"));
        tenantRefs.put(user.orgId(), ref);
        return ref;
    }

    static BoardDto toDto(Board b, String caseRef, String caseTitle) {
        return new BoardDto(b.getId(), b.getTitle(), caseRef, caseTitle, b.getLastSeq(), b.getCreatedAt(),
                b.getUpdatedAt(), b.getCreatedBy());
    }
}
