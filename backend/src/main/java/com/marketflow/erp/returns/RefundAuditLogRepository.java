package com.marketflow.erp.returns;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface RefundAuditLogRepository extends JpaRepository<RefundAuditLogEntity, UUID> {
    List<RefundAuditLogEntity> findByRefundTransactionId(UUID refundTransactionId);
    List<RefundAuditLogEntity> findByActionType(RefundAuditLogEntity.ActionType actionType);
    List<RefundAuditLogEntity> findByPerformedBy(UUID performedBy);
}
