package com.zenohosp.medraw.repo;

import com.zenohosp.medraw.domain.Org;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OrgRepository extends JpaRepository<Org, UUID> {
    Optional<Org> findByHmsTenantRef(String hmsTenantRef);
}
