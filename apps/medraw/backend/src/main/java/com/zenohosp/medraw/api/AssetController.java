package com.zenohosp.medraw.api;

import com.zenohosp.medraw.api.Dtos.ImageDto;
import com.zenohosp.medraw.api.Dtos.ModelDto;
import com.zenohosp.medraw.security.ApiException;
import com.zenohosp.medraw.security.CurrentUser;
import com.zenohosp.medraw.service.ImageService;
import com.zenohosp.medraw.integration.auth.AuthPrincipal;
import com.zenohosp.medraw.service.ModelService;
import com.zenohosp.medraw.service.UploadGate;
import java.util.List;
import java.util.UUID;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api")
public class AssetController {

    private final ModelService models;
    private final ImageService images;
    private final UploadGate gate;

    public AssetController(ModelService models, ImageService images, UploadGate gate) {
        this.models = models;
        this.images = images;
        this.gate = gate;
    }

    @GetMapping("/models")
    public List<ModelDto> list() {
        return models.list(CurrentUser.get());
    }

    @PostMapping(value = "/models", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ModelDto> upload(@RequestParam("file") MultipartFile file,
            @RequestParam(value = "title", required = false) String title) throws Exception {
        if (file.getSize() > ModelService.MAX_BYTES) {
            throw new ApiException(413, "model is larger than 25 MB");
        }
        AuthPrincipal user = CurrentUser.get();
        ModelDto dto = gate.call(() -> models.upload(user, file.getOriginalFilename(), title, file.getBytes()));
        return ResponseEntity.status(HttpStatus.CREATED).body(dto);
    }

    @PostMapping(value = "/boards/{boardId}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ImageDto> uploadImage(@PathVariable UUID boardId, @RequestParam("file") MultipartFile file,
            @RequestParam(value = "role", required = false) String role) throws Exception {
        if (file.getSize() > ImageService.MAX_BYTES) {
            throw new ApiException(413, "image is larger than 25 MB");
        }
        AuthPrincipal user = CurrentUser.get();
        return ResponseEntity.status(HttpStatus.CREATED).body(gate.call(() -> images.upload(user, boardId, role, file.getBytes())));
    }

    @GetMapping("/assets/{id}/content")
    public ResponseEntity<InputStreamResource> content(@PathVariable UUID id) {
        CurrentUser.get();
        ModelService.Content c = models.content(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(c.asset().getMime()))
                .contentLength(c.asset().getByteSize())
                .header(HttpHeaders.CACHE_CONTROL, "private, max-age=31536000, immutable")
                .header("X-Content-Type-Options", "nosniff")
                .body(new InputStreamResource(c.stream()));
    }
}
