package com.zenohosp.medraw.service;

import com.zenohosp.medraw.api.Dtos.CaseDto;
import com.zenohosp.medraw.domain.ClinicalCase;
import com.zenohosp.medraw.integration.auth.AuthPrincipal;
import com.zenohosp.medraw.integration.hms.HmsClient;
import com.zenohosp.medraw.integration.hms.HmsPatient;
import com.zenohosp.medraw.repo.BoardRepository;
import com.zenohosp.medraw.repo.ClinicalCaseRepository;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CaseService {

    private final HmsClient hms;
    private final BoardRepository boards;
    private final ClinicalCaseRepository cases;
    private final BoardService boardService;

    public CaseService(HmsClient hms, BoardRepository boards, ClinicalCaseRepository cases, BoardService boardService) {
        this.hms = hms;
        this.boards = boards;
        this.cases = cases;
        this.boardService = boardService;
    }

    @Transactional(readOnly = true)
    public List<CaseDto> list(AuthPrincipal user) {
        String tenant = boardService.tenantRef(user);
        Map<UUID, Long> countsByCaseId = new HashMap<>();
        for (Object[] row : boards.countByCase()) {
            countsByCaseId.put((UUID) row[0], (Long) row[1]);
        }
        Map<String, Long> countsByRef = new HashMap<>();
        for (ClinicalCase cc : cases.findAllByIdIn(countsByCaseId.keySet())) {
            countsByRef.put(cc.getHmsCaseRef(), countsByCaseId.get(cc.getId()));
        }
        return hms.listCases(tenant).stream().map(c -> {
            HmsPatient p = hms.findPatient(tenant, c.patientRef()).orElse(null);
            return new CaseDto(c.caseRef(), c.patientRef(), p == null ? null : p.displayName(),
                    p == null ? null : p.age(), p == null ? null : p.sex(), c.title(), c.ward(), c.bed(),
                    c.department(), countsByRef.getOrDefault(c.caseRef(), 0L));
        }).toList();
    }
}
