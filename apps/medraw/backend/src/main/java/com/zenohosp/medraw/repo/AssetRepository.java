package com.zenohosp.medraw.repo;

import com.zenohosp.medraw.domain.Asset;
import com.zenohosp.medraw.domain.AssetKind;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AssetRepository extends JpaRepository<Asset, UUID> {
    Optional<Asset> findByIdAndDeletedAtIsNull(UUID id);

    Optional<Asset> findByOrgIdAndSha256(UUID orgId, byte[] sha256);

    List<Asset> findTop200ByKindAndOrgIdAndDeletedAtIsNullOrderByCreatedAtDesc(AssetKind kind, UUID orgId);

    /** The shared library: rows with no hospital, visible to every hospital through the tenant_or_shared policy. */
    List<Asset> findAllByKindAndOrgIdIsNullAndInLibraryTrueAndDeletedAtIsNullOrderByCategoryAscTitleAsc(AssetKind kind);

    /** Same bytes uploaded twice (even at the same instant) end up as one row per hospital. */
    @Modifying
    @Query(value = """
            INSERT INTO assets (org_id, kind, mime, byte_size, sha256, storage_key, in_library, title, contains_phi, created_by)
            VALUES (:orgId, CAST(:kind AS asset_kind), :mime, :size, :sha256, :storageKey, :inLibrary, :title, :containsPhi, :createdBy)
            ON CONFLICT DO NOTHING
            """, nativeQuery = true)
    int insertIfAbsent(@Param("orgId") UUID orgId, @Param("kind") String kind, @Param("mime") String mime,
            @Param("size") long size, @Param("sha256") byte[] sha256, @Param("storageKey") String storageKey,
            @Param("inLibrary") boolean inLibrary, @Param("title") String title,
            @Param("containsPhi") boolean containsPhi, @Param("createdBy") UUID createdBy);
}
