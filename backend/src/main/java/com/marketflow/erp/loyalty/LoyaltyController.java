package com.marketflow.erp.loyalty;

import com.marketflow.erp.security.MarketFlowPrincipal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.springframework.context.annotation.Profile;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

import static com.marketflow.erp.loyalty.LoyaltyDtos.*;

@RestController
@RequestMapping("/api/v1/loyalty")
@Profile("legacy-compat")
public class LoyaltyController {
    private final LoyaltyService loyaltyService;

    public LoyaltyController(LoyaltyService loyaltyService) {
        this.loyaltyService = loyaltyService;
    }

    @GetMapping("/settings")
    @PreAuthorize("hasAuthority('PERM_LOYALTY_CONFIG')")
    public LoyaltyProgramSettingsDto getSettings() {
        return loyaltyService.getSettings();
    }

    @PutMapping("/settings")
    @PreAuthorize("hasAuthority('PERM_LOYALTY_CONFIG')")
    public LoyaltyProgramSettingsDto updateSettings(@Valid @RequestBody LoyaltyProgramSettingsDto request,
                                                    MarketFlowPrincipal actor) {
        return loyaltyService.updateSettings(request, actor);
    }

    @GetMapping("/tiers")
    @PreAuthorize("hasAuthority('PERM_LOYALTY_VIEW')")
    public List<LoyaltyTierDto> getTiers() {
        return loyaltyService.getTiers();
    }

    @PostMapping("/tiers")
    @PreAuthorize("hasAuthority('PERM_LOYALTY_MANAGE')")
    public LoyaltyTierDto createTier(@Valid @RequestBody LoyaltyTierDto request, MarketFlowPrincipal actor) {
        return loyaltyService.createTier(request, actor);
    }

    @PutMapping("/tiers/{tierId}")
    @PreAuthorize("hasAuthority('PERM_LOYALTY_MANAGE')")
    public LoyaltyTierDto updateTier(@PathVariable UUID tierId, @Valid @RequestBody LoyaltyTierDto request,
                                     MarketFlowPrincipal actor) {
        return loyaltyService.updateTier(tierId, request, actor);
    }

    @DeleteMapping("/tiers/{tierId}")
    @PreAuthorize("hasAuthority('PERM_LOYALTY_MANAGE')")
    public void deleteTier(@PathVariable UUID tierId, MarketFlowPrincipal actor) {
        loyaltyService.deleteTier(tierId, actor);
    }

    @GetMapping("/memberships/customer/{customerId}")
    @PreAuthorize("hasAuthority('PERM_LOYALTY_VIEW')")
    public LoyaltyMembershipDto getMembershipByCustomerId(@PathVariable UUID customerId) {
        return loyaltyService.getMembershipByCustomerId(customerId);
    }

    @GetMapping("/memberships/membership-number/{membershipNumber}")
    @PreAuthorize("hasAuthority('PERM_LOYALTY_VIEW')")
    public LoyaltyMembershipDto getMembershipByMembershipNumber(@PathVariable String membershipNumber) {
        return loyaltyService.getMembershipByMembershipNumber(membershipNumber);
    }

    @GetMapping("/memberships/{membershipId}")
    @PreAuthorize("hasAuthority('PERM_LOYALTY_VIEW')")
    public LoyaltyMembershipDto getMembership(@PathVariable UUID membershipId) {
        return loyaltyService.getMembership(membershipId);
    }

    @PostMapping("/memberships/enroll")
    @PreAuthorize("hasAuthority('PERM_LOYALTY_MEMBER_ENROLL')")
    public LoyaltyMembershipDto enrollCustomer(@Valid @RequestBody EnrollCustomerRequest request,
                                               MarketFlowPrincipal actor) {
        return loyaltyService.enrollCustomer(request.customerId(), actor);
    }

    @GetMapping("/memberships/{membershipId}/transactions")
    @PreAuthorize("hasAuthority('PERM_LOYALTY_VIEW')")
    public List<LoyaltyTransactionDto> getMembershipTransactions(@PathVariable UUID membershipId) {
        return loyaltyService.getMembershipTransactions(membershipId);
    }

    @PostMapping("/memberships/{membershipId}/earn")
    @PreAuthorize("hasAuthority('PERM_LOYALTY_POINTS_EARN')")
    public LoyaltyMembershipDto earnPoints(@PathVariable UUID membershipId,
                                           @Valid @RequestBody EarnPointsRequest request,
                                           MarketFlowPrincipal actor) {
        return loyaltyService.earnPoints(membershipId, request.points(), request.referenceId(),
                request.referenceType(), request.description(), actor);
    }

    @GetMapping("/rewards")
    @PreAuthorize("hasAuthority('PERM_LOYALTY_VIEW')")
    public List<LoyaltyDtos.LoyaltyRewardDto> getRewards() {
        return loyaltyService.getAllRewards();
    }
}
