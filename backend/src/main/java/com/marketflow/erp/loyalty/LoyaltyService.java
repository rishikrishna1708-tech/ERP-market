package com.marketflow.erp.loyalty;

import com.marketflow.erp.audit.AuditLogService;
import com.marketflow.erp.customers.CustomerEntity;
import com.marketflow.erp.customers.CustomerRepository;
import com.marketflow.erp.security.MarketFlowPrincipal;
import com.marketflow.erp.staff.StaffProfileRepository;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import static com.marketflow.erp.loyalty.LoyaltyDtos.LoyaltyMembershipDto;
import static com.marketflow.erp.loyalty.LoyaltyDtos.LoyaltyProgramSettingsDto;
import static com.marketflow.erp.loyalty.LoyaltyDtos.LoyaltyTierDto;
import static com.marketflow.erp.loyalty.LoyaltyDtos.LoyaltyTransactionDto;
import static com.marketflow.erp.loyalty.LoyaltyDtos.LoyaltyRewardDto;

@Service
@Profile("legacy-compat")
public class LoyaltyService {
    private final LoyaltyProgramSettingsRepository settingsRepo;
    private final LoyaltyTierRepository tierRepo;
    private final LoyaltyMembershipRepository membershipRepo;
    private final LoyaltyTransactionRepository transactionRepo;
    private final LoyaltyRewardRepository rewardRepo;
    private final CustomerRepository customerRepo;
    private final StaffProfileRepository staffProfileRepo;
    private final AuditLogService auditLog;

    public LoyaltyService(LoyaltyProgramSettingsRepository settingsRepo,
                          LoyaltyTierRepository tierRepo,
                          LoyaltyMembershipRepository membershipRepo,
                          LoyaltyTransactionRepository transactionRepo,
                          LoyaltyRewardRepository rewardRepo,
                          CustomerRepository customerRepo,
                          StaffProfileRepository staffProfileRepo,
                          AuditLogService auditLog) {
        this.settingsRepo = settingsRepo;
        this.tierRepo = tierRepo;
        this.membershipRepo = membershipRepo;
        this.transactionRepo = transactionRepo;
        this.rewardRepo = rewardRepo;
        this.customerRepo = customerRepo;
        this.staffProfileRepo = staffProfileRepo;
        this.auditLog = auditLog;
    }

    @Transactional(readOnly = true)
    public LoyaltyProgramSettingsDto getSettings() {
        LoyaltyProgramSettingsEntity settings = settingsRepo.findById(1L)
                .orElseGet(() -> settingsRepo.save(new LoyaltyProgramSettingsEntity()));
        return toSettingsDto(settings);
    }

    @Transactional
    public LoyaltyProgramSettingsDto updateSettings(LoyaltyProgramSettingsDto request, MarketFlowPrincipal actor) {
        LoyaltyProgramSettingsEntity settings = settingsRepo.findById(1L)
                .orElseGet(() -> new LoyaltyProgramSettingsEntity());

        settings.setProgramName(request.programName());
        settings.setPointsPerRupee(request.pointsPerRupee());
        settings.setRedeemRateRupeesPerPoint(request.redeemRateRupeesPerPoint());
        settings.setEnrollmentEnabled(request.enrollmentEnabled());
        settings.setTierBased(request.tierBased());
        settings.setExpiryDays(request.expiryDays());

        LoyaltyProgramSettingsEntity saved = settingsRepo.save(settings);

        auditLog.record(actor.userId(), "LOYALTY_SETTINGS_UPDATED", "LOYALTY_SETTINGS", UUID.randomUUID(),
                null, toMap(request));

        return toSettingsDto(saved);
    }

    @Transactional(readOnly = true)
    public List<LoyaltyTierDto> getTiers() {
        return tierRepo.findAll()
                .stream()
                .map(this::toTierDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public LoyaltyTierDto createTier(LoyaltyTierDto request, MarketFlowPrincipal actor) {
        if (tierRepo.existsByTierLevel(request.tierLevel())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tier level already exists.");
        }

        LoyaltyTierEntity tier = new LoyaltyTierEntity();
        tier.setTierName(request.tierName());
        tier.setTierLevel(request.tierLevel());
        tier.setMinPointsRequired(request.minPointsRequired());
        tier.setBenefits(request.benefits());
        tier.setActive(request.active());

        LoyaltyTierEntity saved = tierRepo.save(tier);

        auditLog.record(actor.userId(), "LOYALTY_TIER_CREATED", "LOYALTY_TIER", saved.getId(), null,
                toMap(request));

        return toTierDto(saved);
    }

    @Transactional
    public LoyaltyTierDto updateTier(UUID tierId, LoyaltyTierDto request, MarketFlowPrincipal actor) {
        LoyaltyTierEntity tier = tierRepo.findById(tierId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Tier not found."));

        LoyaltyTierDto old = toTierDto(tier);

        tier.setTierName(request.tierName());
        tier.setTierLevel(request.tierLevel());
        tier.setMinPointsRequired(request.minPointsRequired());
        tier.setBenefits(request.benefits());
        tier.setActive(request.active());

        LoyaltyTierEntity saved = tierRepo.save(tier);

        auditLog.record(actor.userId(), "LOYALTY_TIER_UPDATED", "LOYALTY_TIER", saved.getId(),
                toMap(old), toMap(request));

        return toTierDto(saved);
    }

    @Transactional
    public void deleteTier(UUID tierId, MarketFlowPrincipal actor) {
        LoyaltyTierEntity tier = tierRepo.findById(tierId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Tier not found."));

        if (membershipRepo.existsByTier(tier)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot delete tier with active memberships.");
        }

        tierRepo.delete(tier);
        auditLog.record(actor.userId(), "LOYALTY_TIER_DELETED", "LOYALTY_TIER", tierId, null, null);
    }

    @Transactional(readOnly = true)
    public LoyaltyMembershipDto getMembershipByCustomerId(UUID customerId) {
        return membershipRepo.findByCustomerId(customerId)
                .map(this::toMembershipDto)
                .orElse(null);
    }

    @Transactional(readOnly = true)
    public LoyaltyMembershipDto getMembershipByMembershipNumber(String membershipNumber) {
        return membershipRepo.findByMembershipNumber(membershipNumber)
                .map(this::toMembershipDto)
                .orElse(null);
    }

    @Transactional(readOnly = true)
    public LoyaltyMembershipDto getMembership(UUID membershipId) {
        return membershipRepo.findById(membershipId)
                .map(this::toMembershipDto)
                .orElse(null);
    }

    @Transactional
    public LoyaltyMembershipDto enrollCustomer(UUID customerId, MarketFlowPrincipal actor) {
        CustomerEntity customer = customerRepo.findById(customerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found."));

        if (membershipRepo.findByCustomerId(customerId).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Customer already enrolled in loyalty program.");
        }

        LoyaltyProgramSettingsEntity settings = settingsRepo.findById(1L)
                .orElse(new LoyaltyProgramSettingsEntity());

        if (!settings.isEnrollmentEnabled()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Loyalty enrollment is currently disabled.");
        }

        LoyaltyTierEntity defaultTier = tierRepo.findTopByOrderByIdAsc()
                .orElse(null);

        LoyaltyMembershipEntity membership = new LoyaltyMembershipEntity();
        membership.setCustomer(customer);
        membership.setTier(defaultTier);
        membership.setActive(true);

        LoyaltyMembershipEntity saved = membershipRepo.saveAndFlush(membership);

        auditLog.record(actor.userId(), "LOYALTY_MEMBERSHIP_CREATED", "LOYALTY_MEMBERSHIP", saved.getId(), null,
                toMap(customerId, saved.getMembershipNumber()));

        return toMembershipDto(saved);
    }

    @Transactional(readOnly = true)
    public List<LoyaltyTransactionDto> getMembershipTransactions(UUID membershipId) {
        return transactionRepo.findByMembershipId(membershipId)
                .stream()
                .map(this::toTransactionDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public LoyaltyMembershipDto earnPoints(UUID membershipId, int points, UUID referenceId,
                                           LoyaltyTransactionEntity.ReferenceType referenceType,
                                           String description, MarketFlowPrincipal actor) {
        LoyaltyMembershipEntity membership = membershipRepo.findById(membershipId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Membership not found."));

        LoyaltyTransactionEntity transaction = new LoyaltyTransactionEntity();
        transaction.setMembership(membership);
        transaction.setTransactionType(LoyaltyTransactionEntity.TransactionType.EARNED);
        transaction.setPointsAmount(points);
        transaction.setReferenceId(referenceId);
        transaction.setReferenceType(referenceType);
        transaction.setDescription(description);

        membership.addPoints(points);
        int balanceAfter = membership.getCurrentPoints();
        transaction.setBalanceAfter(balanceAfter);

        LoyaltyTransactionEntity savedTransaction = transactionRepo.save(transaction);
        LoyaltyMembershipEntity savedMembership = membershipRepo.save(membership);

        auditLog.record(actor.userId(), "LOYALTY_POINTS_EARNED", "LOYALTY_TRANSACTION", savedTransaction.getId(),
                Map.of("points", points), Map.of("balanceAfter", balanceAfter));

        return toMembershipDto(savedMembership);
    }

    @Transactional(readOnly = true)
    public BigDecimal calculateRefundValue(UUID membershipId) {
        LoyaltyMembershipEntity membership = membershipRepo.findById(membershipId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Membership not found."));

        LoyaltyProgramSettingsEntity settings = settingsRepo.findById(1L)
                .orElse(new LoyaltyProgramSettingsEntity());

        BigDecimal points = BigDecimal.valueOf(membership.getCurrentPoints());
        BigDecimal rate = settings.getRedeemRateRupeesPerPoint();

        return points.multiply(rate);
    }

    @Transactional(readOnly = true)
    public List<LoyaltyRewardDto> getAllRewards() {
        return rewardRepo.findAll()
                .stream()
                .map(this::toRewardDto)
                .collect(Collectors.toList());
    }

    private LoyaltyProgramSettingsDto toSettingsDto(LoyaltyProgramSettingsEntity e) {
        return new LoyaltyProgramSettingsDto(
                e.getProgramName(),
                e.getPointsPerRupee(),
                e.getRedeemRateRupeesPerPoint(),
                e.isEnrollmentEnabled(),
                e.isTierBased(),
                e.getExpiryDays(),
                e.isActive()
        );
    }

    private LoyaltyTierDto toTierDto(LoyaltyTierEntity e) {
        return new LoyaltyTierDto(
                e.getId(),
                e.getTierName(),
                e.getTierLevel(),
                e.getMinPointsRequired(),
                e.getBenefits(),
                e.isActive()
        );
    }

    private LoyaltyMembershipDto toMembershipDto(LoyaltyMembershipEntity e) {
        return new LoyaltyMembershipDto(
                e.getId(),
                e.getCustomer().getId(),
                e.getMembershipNumber(),
                e.getTier() != null ? e.getTier().getId() : null,
                e.getTier() != null ? e.getTier().getTierName() : null,
                e.getCurrentPoints(),
                e.getLifetimePoints(),
                e.getTotalEarned(),
                e.getTotalRedeemed(),
                e.getEnrollmentDate(),
                e.getLastActivityDate(),
                e.isActive()
        );
    }

    private LoyaltyTransactionDto toTransactionDto(LoyaltyTransactionEntity e) {
        return new LoyaltyTransactionDto(
                e.getId(),
                e.getMembership().getId(),
                e.getTransactionType(),
                e.getPointsAmount(),
                e.getReferenceId(),
                e.getReferenceType(),
                e.getDescription(),
                e.getBalanceAfter(),
                e.getCreatedAt()
        );
    }

    private Map<String, Object> toMap(Object o) {
        return Map.of("value", o);
    }

    private Map<String, Object> toMap(UUID customerId, String membershipNumber) {
        return Map.of("customerId", customerId, "membershipNumber", membershipNumber);
    }

    private Map<String, Object> toMap(LoyaltyProgramSettingsDto dto) {
        return Map.of("programName", dto.programName(), "pointsPerRupee", dto.pointsPerRupee(),
                "redeemRateRupeesPerPoint", dto.redeemRateRupeesPerPoint());
    }

    private Map<String, Object> toMap(LoyaltyTierDto dto) {
        return Map.of("tierName", dto.tierName(), "tierLevel", dto.tierLevel());
    }

    private Map<String, Object> toMap(LoyaltyMembershipDto dto) {
        return Map.of("membershipNumber", dto.membershipNumber(), "currentPoints", dto.currentPoints());
    }

    private LoyaltyRewardDto toRewardDto(LoyaltyRewardEntity e) {
        return new LoyaltyRewardDto(
                e.getId(),
                e.getRewardName(),
                e.getDescription(),
                e.getPointsCost(),
                e.getRewardType(),
                e.getRewardValue(),
                e.getUsageLimit(),
                e.getUsageCount(),
                e.isActive()
        );
    }
}