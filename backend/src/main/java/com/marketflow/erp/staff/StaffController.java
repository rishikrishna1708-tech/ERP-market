package com.marketflow.erp.staff;

import com.marketflow.erp.audit.AuditLogResponse;
import com.marketflow.erp.audit.AuditLogService;
import com.marketflow.erp.security.MarketFlowPrincipal;
import com.marketflow.erp.security.Permission;
import com.marketflow.erp.security.RolePermissions;
import com.marketflow.erp.staff.StaffDtos.ChangeRoleRequest;
import com.marketflow.erp.staff.StaffDtos.CreateStaffRequest;
import com.marketflow.erp.staff.StaffDtos.CreateStaffResult;
import com.marketflow.erp.staff.StaffDtos.PermissionDefinition;
import com.marketflow.erp.staff.StaffDtos.PermissionsMatrixResponse;
import com.marketflow.erp.staff.StaffDtos.StaffInviteResponse;
import com.marketflow.erp.staff.StaffDtos.StaffMemberResponse;
import com.marketflow.erp.staff.StaffDtos.SalaryUpdateRequest;
import com.marketflow.erp.staff.StaffDtos.UpdateStaffRequest;
import com.marketflow.erp.users.AppRole;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/staff")
public class StaffController {
    private final StaffService staffService;
    private final AuditLogService auditLogService;

    public StaffController(StaffService staffService, AuditLogService auditLogService) {
        this.staffService = staffService;
        this.auditLogService = auditLogService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_STAFF_VIEW')")
    public List<StaffMemberResponse> list(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) AppRole role,
            @RequestParam(required = false) Boolean active,
            @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return staffService.list(search, role, active).stream().map(member -> visibleSalary(member, actor)).toList();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_STAFF_VIEW')")
    public StaffMemberResponse get(@PathVariable UUID id,
                                   @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return visibleSalary(staffService.get(id), actor);
    }

    @PatchMapping("/{id}/salary")
    @PreAuthorize("hasAuthority('PERM_SALARY_MANAGE')")
    public StaffMemberResponse updateSalary(@PathVariable UUID id,
                                            @Valid @RequestBody SalaryUpdateRequest request,
                                            @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return staffService.updateSalary(id, request.baseSalary(), actor);
    }

    private StaffMemberResponse visibleSalary(StaffMemberResponse member, MarketFlowPrincipal actor) {
        if (actor != null && (actor.role() == AppRole.ADMIN || actor.role() == AppRole.MANAGER)) return member;
        return new StaffMemberResponse(member.userId(), member.profileId(), member.firebaseUid(), member.employeeCode(),
                member.fullName(), member.email(), member.phone(), member.designation(), member.role(), member.active(),
                member.loginEnabled(), member.employmentType(), member.employmentStatus(), member.joiningDate(),
                member.relievingDate(), null, member.notes(), member.lastLoginAt(), member.createdAt(), member.updatedAt());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_STAFF_MANAGE')")
    public CreateStaffResult create(@Valid @RequestBody CreateStaffRequest request,
                                    @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return staffService.create(request, actor);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_STAFF_MANAGE')")
    public StaffMemberResponse update(@PathVariable UUID id,
                                      @Valid @RequestBody UpdateStaffRequest request,
                                      @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return staffService.update(id, request, actor);
    }

    @PatchMapping("/{id}/role")
    @PreAuthorize("hasAuthority('PERM_STAFF_ROLE_ASSIGN')")
    public StaffMemberResponse changeRole(@PathVariable UUID id,
                                          @Valid @RequestBody ChangeRoleRequest request,
                                          @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return staffService.changeRole(id, request.role(), actor);
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAuthority('PERM_STAFF_STATUS_CHANGE')")
    public StaffMemberResponse setActive(@PathVariable UUID id,
                                         @RequestParam boolean active,
                                         @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return staffService.setActive(id, active, actor);
    }

    @PostMapping("/{id}/reset-invite")
    @PreAuthorize("hasAuthority('PERM_STAFF_INVITE')")
    public StaffInviteResponse resetInvite(@PathVariable UUID id,
                                           @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return staffService.generateInviteOrReset(id, actor);
    }

    @GetMapping("/audit-logs")
    @PreAuthorize("hasAuthority('PERM_AUDIT_LOG_VIEW')")
    public Page<AuditLogResponse> auditLogs(
            @RequestParam(required = false) UUID userId,
            @RequestParam(required = false) String action,
            @RequestParam(required = false) String entityType,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size) {
        return auditLogService.list(userId, action, entityType, page, size);
    }

    @GetMapping("/permissions-matrix")
    @PreAuthorize("hasAuthority('PERM_STAFF_VIEW')")
    public PermissionsMatrixResponse permissionsMatrix() {
        List<PermissionDefinition> defs = Arrays.stream(Permission.values())
                .map(p -> new PermissionDefinition(p.name(), p.getDescription()))
                .toList();
        return new PermissionsMatrixResponse(defs, RolePermissions.getMatrixView());
    }
}
