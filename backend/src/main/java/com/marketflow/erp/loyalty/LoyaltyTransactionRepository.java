package com.marketflow.erp.loyalty;

import com.marketflow.erp.loyalty.LoyaltyTransactionEntity.ReferenceType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface LoyaltyTransactionRepository extends JpaRepository<LoyaltyTransactionEntity, UUID> {
    List<LoyaltyTransactionEntity> findByMembershipIdOrderByCreatedAtDesc(UUID membershipId);
    List<LoyaltyTransactionEntity> findByMembershipId(UUID membershipId);
    
    List<LoyaltyTransactionEntity> findByMembershipIdAndTransactionTypeOrderByCreatedAtDesc(
            UUID membershipId, LoyaltyTransactionEntity.TransactionType transactionType);
    
    List<LoyaltyTransactionEntity> findByReferenceTypeAndReferenceId(ReferenceType referenceType, UUID referenceId);
    
    List<LoyaltyTransactionEntity> findByCreatedAtBefore(Instant cutoff);
}
