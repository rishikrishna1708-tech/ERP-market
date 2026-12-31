package com.marketflow.erp.auth;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.UserRecord;
import com.marketflow.erp.audit.AuditLogService;
import com.marketflow.erp.security.Permission;
import com.marketflow.erp.security.MarketFlowPrincipal;
import com.marketflow.erp.security.AuthSessionService;
import com.marketflow.erp.security.RolePermissions;
import com.marketflow.erp.staff.StaffProfileEntity;
import com.marketflow.erp.staff.StaffProfileRepository;
import com.marketflow.erp.users.AppUserEntity;
import com.marketflow.erp.users.AppUserRepository;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private static final Logger logger = LoggerFactory.getLogger(AuthController.class);

    private final AppUserRepository users;
    private final StaffProfileRepository staffProfiles;
    private final AuditLogService auditLog;
    private final AuthSessionService sessions;
    private final FirebaseAuth firebaseAuth;
    private final WorkspaceSecurityEventService workspaceSecurityEvents;

    public AuthController(AppUserRepository users, StaffProfileRepository staffProfiles, AuditLogService auditLog,
                          AuthSessionService sessions, FirebaseAuth firebaseAuth,
                          WorkspaceSecurityEventService workspaceSecurityEvents) {
        this.users = users;
        this.staffProfiles = staffProfiles;
        this.auditLog = auditLog;
        this.sessions = sessions;
        this.firebaseAuth = firebaseAuth;
        this.workspaceSecurityEvents = workspaceSecurityEvents;
    }

    @GetMapping("/me")
    @Transactional
    public CurrentUserResponse me(@AuthenticationPrincipal MarketFlowPrincipal principal) {
        AppUserEntity user = users.findById(principal.userId()).orElse(null);
        Instant now = Instant.now();

        StaffProfileEntity profile = staffProfiles.findByAppUserId(principal.userId()).orElse(null);
        String roleName = principal.role() != null ? principal.role().name() : "CASHIER";
        return new CurrentUserResponse(
                principal.userId(),
                principal.firebaseUid(),
                principal.email(),
                profile != null ? profile.getFullName() : principal.displayName(),
                roleName,
                RolePermissions.namesForRole(principal.role()),
                profile == null ? null : profile.getEmployeeCode(),
                profile == null ? null : profile.getDesignation(),
                profile == null ? null : profile.getPhone(),
                user == null || user.isActive(),
                user == null ? now : user.getLastLoginAt()
        );
    }

    @PostMapping("/logout")
    public SessionEndResponse logout(@AuthenticationPrincipal MarketFlowPrincipal principal,
                                     @RequestBody(required = false) LogoutRequest request) {
        String reason = request != null && "IDLE_TIMEOUT".equals(request.reason()) ? "IDLE_TIMEOUT" : "MANUAL_LOGOUT";
        sessions.endSession(principal.sessionId(), principal.userId(), reason);
        return new SessionEndResponse(true);
    }

    @PostMapping("/password-change-complete")
    public PasswordChangeResponse passwordChangeComplete(@AuthenticationPrincipal MarketFlowPrincipal principal) {
        try {
            UserRecord user = firebaseAuth.getUser(principal.firebaseUid());
            Map<String, Object> claims = user.getCustomClaims();
            Object requiredObject = claims == null ? null : claims.get("passwordChangeRequired");
            Object sinceObject = claims == null ? null : claims.get("passwordChangeRequiredSince");
            if (!Boolean.TRUE.equals(requiredObject)
                    || !(sinceObject instanceof Number since)
                    || user.getTokensValidAfterTimestamp() <= since.longValue()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "A successful password update is required before this account can be activated.");
            }
            firebaseAuth.setCustomUserClaims(
                    principal.firebaseUid(),
                    Map.of(
                            "passwordChangeRequired", false,
                            "passwordChangeRequiredSince", 0L));
            firebaseAuth.revokeRefreshTokens(principal.firebaseUid());
            auditLog.record(principal.userId(), "EMPLOYEE_PASSWORD_CHANGED", "STAFF",
                    principal.userId(), null, Map.of("method", "FIREBASE_CLIENT_PASSWORD_UPDATE"));
            return new PasswordChangeResponse(false);
        } catch (FirebaseAuthException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "The password was updated, but MarketFlow could not clear the first-login requirement.");
        }
    }

    @PostMapping("/validate-workspace")
    @Transactional
    public CurrentUserResponse validateWorkspace(@AuthenticationPrincipal MarketFlowPrincipal principal,
                                                  @RequestBody WorkspaceRequest request,
                                                  HttpServletRequest httpRequest) {
        if (request == null || request.expectedRole() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Expected role is required.");
        }
        AppUserEntity user = users.findById(principal.userId()).orElseThrow();
        if (!user.isActive()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This account is disabled.");
        }
        Permission workspacePermission = permissionFor(request.expectedRole());
        if (user.getRole() != request.expectedRole()
                || !RolePermissions.has(user.getRole(), workspacePermission)) {
            try {
                workspaceSecurityEvents.recordPortalMismatch(
                        principal, request.expectedRole(), httpRequest.getHeader("User-Agent"));
            } catch (RuntimeException exception) {
                logger.error("Could not persist workspace portal mismatch for user {}", user.getId(), exception);
            }
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "WORKSPACE_ROLE_MISMATCH:" + request.expectedRole().name());
        }
        return me(principal);
    }

    @GetMapping("/security-notifications")
    @PreAuthorize("hasAuthority('PERM_AUDIT_LOG_VIEW')")
    public List<WorkspaceSecurityEventService.SecurityNotification> securityNotifications(
            @org.springframework.web.bind.annotation.RequestParam(defaultValue = "20") int limit) {
        return workspaceSecurityEvents.recentNotifications(limit);
    }

    private Permission permissionFor(com.marketflow.erp.users.AppRole role) {
        return switch (role) {
            case ADMIN -> Permission.SETTINGS_MANAGE;
            case MANAGER -> Permission.PURCHASE_VIEW;
            case CASHIER -> Permission.POS_ACCESS;
            case INVENTORY_STAFF -> Permission.INVENTORY_VIEW;
            case ACCOUNTS -> Permission.ACCOUNTS_VIEW;
        };
    }

    public record WorkspaceRequest(com.marketflow.erp.users.AppRole expectedRole) { }
    public record SessionEndResponse(boolean ended) { }
    public record LogoutRequest(String reason) { }
    public record PasswordChangeResponse(boolean passwordChangeRequired) { }

    @GetMapping("/permissions")
    public PermissionsResponse permissions(@AuthenticationPrincipal MarketFlowPrincipal principal) {
        String roleName = principal.role() != null ? principal.role().name() : "CASHIER";
        return new PermissionsResponse(roleName, RolePermissions.namesForRole(principal.role()));
    }

    public record CurrentUserResponse(
            UUID id,
            String firebaseUid,
            String email,
            String displayName,
            String role,
            List<String> permissions,
            String employeeCode,
            String designation,
            String phone,
            boolean active,
            Instant lastLoginAt
    ) { }

    public record PermissionsResponse(String role, List<String> permissions) { }
}
