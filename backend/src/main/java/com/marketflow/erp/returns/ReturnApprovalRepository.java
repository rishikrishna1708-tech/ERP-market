package com.marketflow.erp.returns;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ReturnApprovalRepository extends JpaRepository<ReturnApprovalEntity, UUID> {
    List<ReturnApprovalEntity> findByApprovalStatus(ReturnApprovalEntity.ApprovalStatus status);
    List<ReturnApprovalEntity> findByApproverId(UUID approverId);
}
