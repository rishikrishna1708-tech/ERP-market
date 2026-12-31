package com.marketflow.erp.returns;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.marketflow.erp.staff.StaffProfileEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import org.hibernate.annotations.ColumnDefault;

import java.time.Instant;
import java.util.UUID;

@Entity
@jakarta.persistence.Table(name = "return_approvals", schema = "public")
public class ReturnApprovalEntity {
    public enum ApprovalStatus {
        APPROVED, REJECTED
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "return_id")
    private SalesReturnEntity salesReturn;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "approver_id")
    private StaffProfileEntity approver;

    @Enumerated(EnumType.STRING)
    @Column(name = "approval_status", nullable = false, length = 20)
    private ApprovalStatus approvalStatus;

    @Column(columnDefinition = "text")
    private String approvalNotes;

    @Column(name = "inspected_items", nullable = false, columnDefinition = "jsonb")
    @JsonIgnore
    private String inspectedItems = "{}"; // JSONB stored as string

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected ReturnApprovalEntity() { }

    @jakarta.persistence.PrePersist
    void onCreate() {
        createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public SalesReturnEntity getSalesReturn() { return salesReturn; }
    public void setSalesReturn(SalesReturnEntity salesReturn) { this.salesReturn = salesReturn; }
    public StaffProfileEntity getApprover() { return approver; }
    public void setApprover(StaffProfileEntity approver) { this.approver = approver; }
    public ApprovalStatus getApprovalStatus() { return approvalStatus; }
    public void setApprovalStatus(ApprovalStatus approvalStatus) { this.approvalStatus = approvalStatus; }
    public String getApprovalNotes() { return approvalNotes; }
    public void setApprovalNotes(String approvalNotes) { this.approvalNotes = approvalNotes; }
    public String getInspectedItems() { return inspectedItems; }
    public void setInspectedItems(String inspectedItems) { this.inspectedItems = inspectedItems; }
    public Instant getCreatedAt() { return createdAt; }
}
