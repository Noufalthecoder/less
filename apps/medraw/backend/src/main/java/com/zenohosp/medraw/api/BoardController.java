package com.zenohosp.medraw.api;

import com.zenohosp.medraw.api.Dtos.BoardDetailDto;
import com.zenohosp.medraw.api.Dtos.BoardDto;
import com.zenohosp.medraw.api.Dtos.CaseDto;
import com.zenohosp.medraw.api.Dtos.CreateBoardRequest;
import com.zenohosp.medraw.api.Dtos.RenameBoardRequest;
import com.zenohosp.medraw.api.Dtos.UserDto;
import com.zenohosp.medraw.integration.auth.AuthPrincipal;
import com.zenohosp.medraw.security.CurrentUser;
import com.zenohosp.medraw.service.BoardService;
import com.zenohosp.medraw.service.CaseService;
import com.zenohosp.medraw.sync.SyncNotifier;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class BoardController {

    private final BoardService boards;
    private final CaseService cases;
    private final SyncNotifier sync;

    public BoardController(BoardService boards, CaseService cases, SyncNotifier sync) {
        this.boards = boards;
        this.cases = cases;
        this.sync = sync;
    }

    @GetMapping("/me")
    public UserDto me() {
        AuthPrincipal p = CurrentUser.get();
        return new UserDto(p.userId(), p.displayName(), p.role(), p.orgId());
    }

    @GetMapping("/cases")
    public List<CaseDto> cases() {
        return cases.list(CurrentUser.get());
    }

    @GetMapping("/cases/{caseRef}/boards")
    public List<BoardDto> caseBoards(@PathVariable String caseRef) {
        return boards.listForCase(CurrentUser.get(), caseRef);
    }

    @GetMapping("/boards")
    public List<BoardDto> list(@RequestParam(defaultValue = "recent") String kind) {
        AuthPrincipal user = CurrentUser.get();
        return "teaching".equals(kind) ? boards.listTeaching(user) : boards.listRecent(user);
    }

    @PostMapping("/boards")
    public ResponseEntity<BoardDto> create(@Valid @RequestBody CreateBoardRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(boards.create(CurrentUser.get(), req.title(), req.caseRef()));
    }

    @GetMapping("/boards/{id}")
    public BoardDetailDto open(@PathVariable UUID id) {
        return boards.open(CurrentUser.get(), id);
    }

    @PatchMapping("/boards/{id}")
    public BoardDto rename(@PathVariable UUID id, @Valid @RequestBody RenameBoardRequest req) {
        return boards.rename(CurrentUser.get(), id, req.title());
    }

    @DeleteMapping("/boards/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        boards.softDelete(CurrentUser.get(), id);
        // The delete is committed by now; the announcement runs in the background and cannot fail the request.
        sync.boardGone(id);
        return ResponseEntity.noContent().build();
    }
}
