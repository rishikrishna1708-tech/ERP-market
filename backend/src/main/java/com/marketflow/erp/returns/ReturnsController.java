package com.marketflow.erp.returns;

import com.marketflow.erp.security.MarketFlowPrincipal;
import jakarta.validation.Valid;
import org.springframework.context.annotation.Profile;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

import static com.marketflow.erp.returns.ReturnsDtos.*;

@RestController
@RequestMapping("/api/v1/returns")
@Profile("legacy-compat")
public class ReturnsController {
    private final ReturnsService returnsService;

    public ReturnsController(ReturnsService returnsService) {
        this.returnsService = returnsService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_RETURNS_VIEW')")
    public List<SalesReturnDto> listReturns(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) UUID customerId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return returnsService.listReturns(status, customerId, page, size);
    }

    @GetMapping("/{returnId}")
    @PreAuthorize("hasAuthority('PERM_RETURNS_VIEW')")
    public SalesReturnDto getReturn(@PathVariable UUID returnId) {
        return returnsService.getReturn(returnId);
    }

    @GetMapping("/{returnId}/items")
    @PreAuthorize("hasAuthority('PERM_RETURNS_VIEW')")
    public List<SalesReturnItemDto> getReturnItems(@PathVariable UUID returnId) {
        return returnsService.getReturnItems(returnId);
    }

    @PostMapping
    @PreAuthorize("hasAuthority('PERM_RETURNS_CREATE')")
    public SalesReturnDto createReturn(@Valid @RequestBody CreateReturnRequest request,
                                       MarketFlowPrincipal actor) {
        return returnsService.createReturn(request, actor);
    }

    @PutMapping("/{returnId}/approve")
    @PreAuthorize("hasAuthority('PERM_RETURNS_APPROVE')")
    public SalesReturnDto approveReturn(@PathVariable UUID returnId,
                                        @Valid @RequestBody ApproveReturnRequest request,
                                        MarketFlowPrincipal actor) {
        return returnsService.approveReturn(returnId, request, actor);
    }

    @PutMapping("/{returnId}/reject")
    @PreAuthorize("hasAuthority('PERM_RETURNS_INSPECT')")
    public SalesReturnDto rejectReturn(@PathVariable UUID returnId,
                                       @RequestParam String notes,
                                       MarketFlowPrincipal actor) {
        return returnsService.rejectReturn(returnId, notes, actor);
    }

    @PostMapping("/{returnId}/refund")
    @PreAuthorize("hasAuthority('PERM_REFUND_PROCESS')")
    public RefundTransactionDto processRefund(@PathVariable UUID returnId,
                                              @Valid @RequestBody ProcessRefundRequest request,
                                              MarketFlowPrincipal actor) {
        return returnsService.processRefund(returnId, request, actor);
    }

    @GetMapping("/refunds")
    @PreAuthorize("hasAuthority('PERM_REFUND_PROCESS')")
    public List<RefundTransactionDto> getRefunds(
            @RequestParam(required = false) UUID customerId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return returnsService.getRefunds(customerId, page, size);
    }
}
