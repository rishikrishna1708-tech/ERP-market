package com.marketflow.erp.loyalty;

import com.marketflow.erp.customers.CustomerEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface LoyaltyMembershipRepository extends JpaRepository<LoyaltyMembershipEntity, UUID> {
    Optional<LoyaltyMembershipEntity> findByCustomerId(UUID customerId);

    Optional<LoyaltyMembershipEntity> findByCustomer(CustomerEntity customer);

    Optional<LoyaltyMembershipEntity> findByMembershipNumber(String membershipNumber);

    List<LoyaltyMembershipEntity> findByActiveTrueOrderByLastActivityDateDesc();

    List<LoyaltyMembershipEntity> findByActiveTrueAndCurrentPointsGreaterThanEqual(Integer minPoints);

    List<LoyaltyMembershipEntity> findByCustomerIn(List<CustomerEntity> customers);

    List<LoyaltyMembershipEntity> findByTier(LoyaltyTierEntity tier);

    boolean existsByTier(LoyaltyTierEntity tier);
}
