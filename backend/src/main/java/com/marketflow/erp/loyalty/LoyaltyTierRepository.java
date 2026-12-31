package com.marketflow.erp.loyalty;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface LoyaltyTierRepository extends JpaRepository<LoyaltyTierEntity, UUID> {
    Optional<LoyaltyTierEntity> findByTierLevel(Integer tierLevel);

    Optional<LoyaltyTierEntity> findByTierName(String tierName);

    java.util.List<LoyaltyTierEntity> findByActiveTrueOrderByTierLevelAsc();

    Optional<LoyaltyTierEntity> findTopByOrderByIdAsc();

    boolean existsByTierLevel(Integer tierLevel);
}
