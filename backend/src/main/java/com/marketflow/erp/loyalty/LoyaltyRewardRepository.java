package com.marketflow.erp.loyalty;

import com.marketflow.erp.loyalty.LoyaltyRewardEntity.RewardType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface LoyaltyRewardRepository extends JpaRepository<LoyaltyRewardEntity, UUID> {
    List<LoyaltyRewardEntity> findByActiveTrueOrderByPointsCostAsc();

    List<LoyaltyRewardEntity> findByActiveTrueAndRewardTypeOrderByPointsCostAsc(RewardType rewardType);

    List<LoyaltyRewardEntity> findByTierId(UUID tierId);

    List<LoyaltyRewardEntity> findByUsageCountLessThanUsageLimitOrderByPointsCostAsc();

    boolean existsByRewardName(String rewardName);
}
