package com.marketflow.erp.loyalty;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class LoyaltyDtos {
    private LoyaltyDtos() { }

    // Settings DTOs
    public record LoyaltyProgramSettingsDto(
            String programName,
            Integer pointsPerRupee,
            BigDecimal redeemRateRupeesPerPoint,
            boolean enrollmentEnabled,
            boolean tierBased,
            Integer expiryDays,
            boolean active
    ) { }

    // Tier DTOs
    public record LoyaltyTierDto(
            UUID id,
            @NotBlank String tierName,
            @NotNull @Min(0) Integer tierLevel,
            @NotNull @Min(0) Integer minPointsRequired,
            String benefits,
            boolean active
    ) { }

    // Membership DTOs
    public record LoyaltyMembershipDto(
            UUID id,
            UUID customerId,
            String membershipNumber,
            UUID tierId,
            String tierName,
            @Min(0) Integer currentPoints,
            @Min(0) Integer lifetimePoints,
            @NotNull Long totalEarned,
            @NotNull Long totalRedeemed,
            Instant enrollmentDate,
            Instant lastActivityDate,
            boolean active
    ) { }

    // Transaction DTOs
    public record LoyaltyTransactionDto(
            UUID id,
            UUID membershipId,
            LoyaltyTransactionEntity.TransactionType transactionType,
            Integer pointsAmount,
            UUID referenceId,
            LoyaltyTransactionEntity.ReferenceType referenceType,
            String description,
            Integer balanceAfter,
            Instant createdAt
    ) { }

    // Reward DTOs
    public record LoyaltyRewardDto(
            UUID id,
            String rewardName,
            String description,
            Integer pointsCost,
            LoyaltyRewardEntity.RewardType rewardType,
            BigDecimal rewardValue,
            Integer usageLimit,
            Integer usageCount,
            boolean active
    ) { }

    // Request DTOs
    public record CreateTierRequest(
            @NotBlank String tierName,
            @NotNull @Min(0) Integer tierLevel,
            @NotNull @Min(0) Integer minPointsRequired,
            String benefits,
            boolean active
    ) { }

    public record UpdateTierRequest(
            @NotBlank String tierName,
            @NotNull @Min(0) Integer tierLevel,
            @NotNull @Min(0) Integer minPointsRequired,
            String benefits,
            boolean active
    ) { }

    public record EnrollCustomerRequest(UUID customerId) { }

    public record EarnPointsRequest(
            @NotNull UUID membershipId,
            @NotNull @Min(1) Integer points,
            @NotNull UUID referenceId,
            LoyaltyTransactionEntity.ReferenceType referenceType,
            String description
    ) { }

    public record RedeemPointsRequest(
            @NotNull UUID membershipId,
            @NotNull @Min(1) Integer points,
            @NotNull LoyaltyRewardEntity.RewardType rewardType,
            UUID rewardId,
            String description
    ) { }

    // Response DTOs
    public record LoyaltyMembershipResponse(
            LoyaltyMembershipDto membership,
            String message
    ) { }

    public record LoyaltyPointsSummary(
            UUID membershipId,
            Integer currentPoints,
            Integer lifetimePoints,
            Long totalEarned,
            Long totalRedeemed,
            BigDecimal estimatedValue,
            Instant lastActivityDate
    ) { }

    public record TierProgress(
            UUID membershipId,
            UUID currentTierId,
            String currentTierName,
            Integer currentTierLevel,
            Integer currentPoints,
            Integer pointsToNextTier,
            List<TierProgressOption> progressOptions
    ) { }

    public record TierProgressOption(
            UUID tierId,
            String tierName,
            Integer tierLevel,
            Integer minPointsRequired,
            Integer pointsNeeded
    ) { }
}
