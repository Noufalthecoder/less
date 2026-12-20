package com.zenohosp.medraw.service;

import com.zenohosp.medraw.api.Dtos.ModelDto;
import com.zenohosp.medraw.domain.Asset;
import com.zenohosp.medraw.domain.AssetKind;
import com.zenohosp.medraw.integration.auth.AuthPrincipal;
import com.zenohosp.medraw.integration.scan.FileScanner;
import com.zenohosp.medraw.integration.storage.BlobStorage;
import com.zenohosp.medraw.repo.AssetRepository;
import com.zenohosp.medraw.security.ApiException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 3D models (.glb) for boards: validated, scanned, stored once per hospital by SHA-256. */
@Service
public class ModelService {

    public static final String GLB_MIME = "model/gltf-binary";
    public static final int MAX_BYTES = 25 * 1024 * 1024;
    private static final int GLB_MAGIC = 0x46546C67;

    public record Content(Asset asset, InputStream stream) {
    }

    private final AssetRepository assets;
    private final BlobStorage blobs;
    private final FileScanner scanner;
    private final AuditService audit;
    private final org.springframework.transaction.support.TransactionTemplate tx;

    public ModelService(AssetRepository assets, BlobStorage blobs, FileScanner scanner, AuditService audit,
            org.springframework.transaction.support.TransactionTemplate tx) {
        this.tx = tx;
        this.assets = assets;
        this.blobs = blobs;
        this.scanner = scanner;
        this.audit = audit;
    }

    /** The bucket transfer happens outside any transaction, so it never ties up a database connection. */
    public ModelDto upload(AuthPrincipal user, String fileName, String title, byte[] data) {
        requireGlb(data);
        if (!scanner.scan(fileName == null ? "model.glb" : fileName, data).clean()) {
            throw new ApiException(422, "file was rejected by the malware scan");
        }
        String shaHex = blobs.put(data);
        byte[] sha = HexFormat.of().parseHex(shaHex);
        String cleanTitle = cleanTitle(title, fileName);
        return tx.execute(s -> {
            int inserted = assets.insertIfAbsent(user.orgId(), AssetKind.model3d.name(), GLB_MIME, data.length, sha,
                    user.orgId() + "/" + shaHex, true, cleanTitle, false, user.userId());
            Asset asset = assets.findByOrgIdAndSha256(user.orgId(), sha)
                    .orElseThrow(() -> new ApiException(500, "model was not stored"));
            if (asset.getKind() != AssetKind.model3d || asset.getDeletedAt() != null) {
                throw new ApiException(409, "this file already exists and cannot be used as a 3D model");
            }
            if (inserted > 0) {
                audit.record(user.userId(), "asset.upload", null, "asset", asset.getId().toString(),
                        Map.of("kind", "model3d", "bytes", data.length));
            }
            return toDto(asset);
        });
    }

    @Transactional(readOnly = true)
    public List<ModelDto> list(AuthPrincipal user) {
        List<ModelDto> out = new java.util.ArrayList<>();
        assets.findAllByKindAndOrgIdIsNullAndInLibraryTrueAndDeletedAtIsNullOrderByCategoryAscTitleAsc(AssetKind.model3d)
                .stream().filter(a -> !Boolean.TRUE.equals(a.getMeta() == null ? null : a.getMeta().get("superseded")))
                .forEach(a -> out.add(toDto(a)));
        assets.findTop200ByKindAndOrgIdAndDeletedAtIsNullOrderByCreatedAtDesc(AssetKind.model3d, user.orgId())
                .forEach(a -> out.add(toDto(a)));
        return out;
    }

    /**
     * Row-level security limits the lookup to this hospital (or the shared library). The bucket is opened
     * only after that short transaction has ended, so a slow download never holds a database connection.
     */
    public Content content(UUID assetId) {
        Asset asset = tx.execute(s -> assets.findByIdAndDeletedAtIsNull(assetId).orElseThrow(() -> ApiException.notFound("file")));
        String blobKey = HexFormat.of().formatHex(asset.getSha256());
        InputStream in = blobs.open(blobKey).orElseThrow(() -> ApiException.notFound("file"));
        return new Content(asset, in);
    }

    /** GLB header: magic "glTF", version 2, declared length equals the real length. */
    static void requireGlb(byte[] data) {
        if (data == null || data.length < 20) {
            throw new ApiException(400, "not a .glb file");
        }
        if (data.length > MAX_BYTES) {
            throw new ApiException(413, "model is larger than 25 MB");
        }
        ByteBuffer header = ByteBuffer.wrap(data, 0, 12).order(ByteOrder.LITTLE_ENDIAN);
        int magic = header.getInt();
        int version = header.getInt();
        long length = Integer.toUnsignedLong(header.getInt());
        if (magic != GLB_MAGIC || version != 2 || length != data.length) {
            throw new ApiException(400, "not a valid .glb (binary glTF 2.0) file");
        }
    }

    static String cleanTitle(String title, String fileName) {
        String raw = title != null && !title.isBlank() ? title : fileName == null ? "3D model" : fileName;
        String t = raw.replaceAll("\\p{Cntrl}", "").replaceAll("(?i)\\.glb$", "").replaceAll("[\\\\/]+", " ").trim();
        if (t.isEmpty()) {
            t = "3D model";
        }
        return t.length() > 80 ? t.substring(0, 80) : t;
    }

    private static ModelDto toDto(Asset a) {
        List<String> keywords = new java.util.ArrayList<>();
        if (a.getKeywords() != null) {
            for (Object perLanguage : a.getKeywords().values()) {
                if (perLanguage instanceof java.util.Collection<?> words) {
                    words.forEach(w -> keywords.add(String.valueOf(w)));
                }
            }
        }
        Map<String, Object> meta = a.getMeta() == null ? Map.of() : a.getMeta();
        Integer parts = meta.get("parts") instanceof Number n ? n.intValue() : null;
        UUID thumbnail = null;
        if (meta.get("thumbnailAssetId") instanceof String id) {
            try {
                thumbnail = UUID.fromString(id);
            } catch (IllegalArgumentException ignored) {
                // malformed metadata: the picker simply shows no thumbnail
            }
        }
        return new ModelDto(a.getId(), a.getTitle(), a.getByteSize(), a.getCreatedAt(),
                a.getOrgId() == null ? "library" : "uploaded", a.getCategory(), a.getLicense(), a.getAttribution(),
                a.getSourceUrl(), keywords, parts, thumbnail);
    }
}
