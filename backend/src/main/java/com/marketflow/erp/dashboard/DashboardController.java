package com.marketflow.erp.dashboard;

import com.marketflow.erp.security.MarketFlowPrincipal;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/dashboard")
public class DashboardController {
    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_DASHBOARD_VIEW')")
    public DashboardResponse getDashboard(@RequestParam(defaultValue = "7d") String period,
                                          @AuthenticationPrincipal MarketFlowPrincipal principal) {
        return dashboardService.getDashboard(period, principal);
    }
}
