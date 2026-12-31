package com.marketflow.erp.returns;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "refund_audit_log", schema = "public")
public class RefundAuditLogEntity {
    public enum ActionType {
        CREATED, REJECTED, REVERSED, PARTIAL_REFUND
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "refund_transaction_id", nullable = false)
    private UUID refundTransactionId;

    @Column(name = "action_type", nullable = false, length = 25)
    private ActionType actionType;

    @Column(name = "previous_amount", precision = 15, scale = 4)
    private String previousAmount; // JSON representation for tracking changes

    @Column(name = "new_amount", precision = 15, scale = 4)
    private String newAmount;

    @Column(columnDefinition = "text")
    private String notes;

    @Column(name = "performed_by")
    private UUID performedBy;

    @Column(name = "performed_at", nullable = false)
    private Instant performedAt;

    @Column(name = "metadata", columnDefinition = "jsonb")
    @JsonIgnore
    private String metadata = "{}"; // JSONB stored as string

    protected RefundAuditLogEntity() { }

    @jakarta.persistence.PrePersist
    void onCreate() {
        performedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public UUID getRefundTransactionId() { return refundTransactionId; }
    public void setRefundTransactionId(UUID refundTransactionId) { this.refundTransactionId = refundTransactionId; }
    public ActionType getActionType() { return actionType; }
    public void setActionType(ActionType actionType) { this.actionType = actionType; }
    public String getPreviousAmount() { return previousAmount; }
    public void setPreviousAmount(String previousAmount) { this.previousAmount = previousAmount; }
    public String getNewAmount() { return newAmount; }
    public void setNewAmount(String newAmount) { this.newAmount = newAmount; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public UUID getPerformedBy() { return performedBy; }
    public void setPerformedBy(UUID performedBy) { this.performedBy = performedBy; }
    public Instant getPerformedAt() { return performedAt; }
    public void setPerformedAt(Instant performedAt) { this.performedAt = performedAt; }
    public String getMetadata() { return metadata; }
    public void setMetadata(String metadata) { this.metadata = metadata; }
}
