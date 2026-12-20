package com.zenohosp.medraw.repo;

import com.zenohosp.medraw.domain.AppUser;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AppUserRepository extends JpaRepository<AppUser, UUID> {
    List<AppUser> findAllByActiveTrueOrderByDisplayName();

    List<AppUser> findAllByIdIn(Collection<UUID> ids);

    Optional<AppUser> findByHmsUserRef(String hmsUserRef);

    /** Race-safe: two tabs of one new guest create a single user row. */
    @Modifying
    @Query(value = """
            INSERT INTO users (org_id, hms_user_ref, display_name, role)
            VALUES (:orgId, :ref, :name, 'resident')
            ON CONFLICT (org_id, hms_user_ref) DO NOTHING
            """, nativeQuery = true)
    int insertGuestIfAbsent(@Param("orgId") UUID orgId, @Param("ref") String ref, @Param("name") String name);

    @Modifying(clearAutomatically = true)
    @Query(value = "UPDATE users SET display_name = :name WHERE id = :id", nativeQuery = true)
    int rename(@Param("id") UUID id, @Param("name") String name);
}
