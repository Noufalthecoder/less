package com.zenohosp.medraw.service;

import com.zenohosp.medraw.api.Dtos.ImageDto;
import com.zenohosp.medraw.domain.Asset;
import com.zenohosp.medraw.domain.AssetKind;
import com.zenohosp.medraw.domain.Board;
import com.zenohosp.medraw.domain.BoardAccess;
import com.zenohosp.medraw.integration.auth.AuthPrincipal;
import com.zenohosp.medraw.integration.scan.FileScanner;
import com.zenohosp.medraw.integration.storage.BlobStorage;
import com.zenohosp.medraw.repo.AssetRepository;
import com.zenohosp.medraw.repo.BoardRepository;
import com.zenohosp.medraw.security.ApiException;
import java.util.HexFormat;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Board images (X-rays, ECGs, photos). The browser strips hidden metadata before upload; this service is the
 * second wall and refuses any file that still carries it. Same bytes are stored once per hospital.
 */
@Service
public class ImageService {

    public static final int MAX_BYTES = 25 * 1024 * 1024;

    private final AssetRepository assets;
    private final BoardRepository boards;
    private final BoardAccessService access;
    private final BlobStorage blobs;
    private final FileScanner scanner;
    private final AuditService audit;
    private final TransactionTemplate tx;

    public ImageService(AssetRepository assets, BoardRepository boards, BoardAccessService access, BlobStorage blobs,
            FileScanner scanner, AuditService audit, TransactionTemplate tx) {
        this.tx = tx;
        this.assets = assets;
        this.boards = boards;
        this.access = access;
        this.blobs = blobs;
        this.scanner = scanner;
        this.audit = audit;
    }

    /**
     * Three short steps so that no database connection is held while the file travels to the bucket:
     * check access, store the bytes (no transaction), then record the asset.
     */
    public ImageDto upload(AuthPrincipal user, UUID boardId, String role, byte[] data) {
        if (data == null || data.length == 0) {
            throw new ApiException(400, "an image file is required");
        }
        if (data.length > MAX_BYTES) {
            throw new ApiException(413, "image is larger than 25 MB");
        }
        ImageInspector.Type type = ImageInspector.sniff(data)
                .orElseThrow(() -> new ApiException(415, "only PNG, JPEG and WebP images can be added"));
        Optional<String> metadata = ImageInspector.findMetadata(type, data);
        if (metadata.isPresent()) {
            throw new ApiException(422, "image still contains hidden data (" + metadata.get() + "); it must be removed before upload");
        }
        String shaHex = sha256Hex(data);
        byte[] sha = HexFormat.of().parseHex(shaHex);
        boolean known = Boolean.TRUE.equals(tx.execute(s -> {
            requireEditor(user, boardId);
            return assets.findByOrgIdAndSha256(user.orgId(), sha).isPresent();
        }));
        // The same picture again (D9): it is already scanned and stored, so the bucket is not contacted.
        if (!known) {
            if (!scanner.scan("board-image." + type.name().toLowerCase(), data).clean()) {
                throw new ApiException(422, "file was rejected by the malware scan");
            }
            blobs.put(data);
        }
        return tx.execute(s -> {
            // Access is checked again: it may have been revoked, or the board deleted, during the transfer.
            requireEditor(user, boardId);
            int inserted = assets.insertIfAbsent(user.orgId(), AssetKind.image.name(), type.mime, data.length, sha,
                    user.orgId() + "/" + shaHex, false, null, true, user.userId());
            Asset asset = assets.findByOrgIdAndSha256(user.orgId(), sha)
                    .orElseThrow(() -> new ApiException(500, "image was not stored"));
            if (asset.getKind() != AssetKind.image || asset.getDeletedAt() != null) {
                throw new ApiException(409, "this file already exists and cannot be used as a board image");
            }
            audit.record(user.userId(), "asset.upload", boardId, "asset", asset.getId().toString(),
                    Map.of("kind", "image", "role", "original".equals(role) ? "original" : "display", "bytes", data.length,
                            "new", inserted > 0));
            return new ImageDto(asset.getId(), asset.getMime(), asset.getByteSize());
        });
    }

    private static String sha256Hex(byte[] data) {
        try {
            return HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(data));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private void requireEditor(AuthPrincipal user, UUID boardId) {
        Board board = boards.findByIdAndDeletedAtIsNull(boardId).orElseThrow(() -> ApiException.notFound("board"));
        BoardAccess level = access.resolve(board, user).orElseThrow(ApiException::forbidden);
        if (!level.canEdit()) {
            throw ApiException.forbidden();
        }
    }
}
