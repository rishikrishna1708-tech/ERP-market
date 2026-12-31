package com.marketflow.erp.catalog;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UnitRepository extends JpaRepository<UnitEntity, UUID> {
    List<UnitEntity> findAllByActiveTrueOrderByNameAsc();
    Optional<UnitEntity> findByCodeIgnoreCase(String code);
}
