package com.marketflow.erp.staff;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface StaffProfileRepository extends JpaRepository<StaffProfileEntity, UUID> {
    Optional<StaffProfileEntity> findByAppUserId(UUID appUserId);

    boolean existsByEmployeeCodeIgnoreCase(String employeeCode);

    Optional<StaffProfileEntity> findByEmployeeCodeIgnoreCase(String employeeCode);
}
