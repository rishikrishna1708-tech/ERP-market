package com.marketflow.erp.auth;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.UserRecord;
import com.marketflow.erp.audit.AuditLogService;
import com.marketflow.erp.security.AuthSessionService;
import com.marketflow.erp.security.MarketFlowPrincipal;
import com.marketflow.erp.staff.StaffProfileRepository;
import com.marketflow.erp.users.AppRole;
import com.marketflow.erp.users.AppUserEntity;
import com.marketflow.erp.users.AppUserRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.ArgumentMatchers.eq;

class AuthControllerTest {
    @Test
    void passwordChangeCompleteRejectsWithoutCredentialUpdate() throws FirebaseAuthException {
        FirebaseAuth firebaseAuth = mock(FirebaseAuth.class);
        AuthController controller = new AuthController(
                mock(AppUserRepository.class),
                mock(StaffProfileRepository.class),
                mock(AuditLogService.class),
                mock(AuthSessionService.class),
                firebaseAuth,
                mock(WorkspaceSecurityEventService.class));
        MarketFlowPrincipal principal = new MarketFlowPrincipal(
                UUID.randomUUID(), "employee-fuid", "employee@test.com",
                "Employee", AppRole.CASHIER, UUID.randomUUID());
        UserRecord user = mock(UserRecord.class);
        when(user.getCustomClaims()).thenReturn(Map.of(
                "passwordChangeRequired", true,
                "passwordChangeRequiredSince", 2000L));
        when(user.getTokensValidAfterTimestamp()).thenReturn(1000L);
        when(firebaseAuth.getUser("employee-fuid")).thenReturn(user);

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> controller.passwordChangeComplete(principal));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
    }

    @Test
    void passwordChangeCompleteAcceptsVerifiedCredentialUpdate() throws FirebaseAuthException {
        FirebaseAuth firebaseAuth = mock(FirebaseAuth.class);
        AuditLogService auditLog = mock(AuditLogService.class);
        AuthController controller = new AuthController(
                mock(AppUserRepository.class),
                mock(StaffProfileRepository.class),
                auditLog,
                mock(AuthSessionService.class),
                firebaseAuth,
                mock(WorkspaceSecurityEventService.class));
        MarketFlowPrincipal principal = new MarketFlowPrincipal(
                UUID.randomUUID(), "employee-fuid", "employee@test.com",
                "Employee", AppRole.CASHIER, UUID.randomUUID());
        UserRecord user = mock(UserRecord.class);
        when(user.getCustomClaims()).thenReturn(Map.of(
                "passwordChangeRequired", true,
                "passwordChangeRequiredSince", 1000L));
        when(user.getTokensValidAfterTimestamp()).thenReturn(2000L);
        when(firebaseAuth.getUser("employee-fuid")).thenReturn(user);

        AuthController.PasswordChangeResponse response = controller.passwordChangeComplete(principal);

        assertEquals(false, response.passwordChangeRequired());
        verify(firebaseAuth).setCustomUserClaims(
                "employee-fuid",
                Map.of("passwordChangeRequired", false, "passwordChangeRequiredSince", 0L));
        verify(firebaseAuth).revokeRefreshTokens("employee-fuid");
    }

    @Test
    void cashierCannotOpenTheAdministratorPortal() {
        assertPortalMismatchIsRejectedAndRecorded(AppRole.CASHIER);
    }

    @Test
    void managerCannotOpenTheAdministratorPortal() {
        assertPortalMismatchIsRejectedAndRecorded(AppRole.MANAGER);
    }

    private void assertPortalMismatchIsRejectedAndRecorded(AppRole actualRole) {
        UUID userId = UUID.randomUUID();
        MarketFlowPrincipal principal = new MarketFlowPrincipal(
                userId, "employee-fuid", "employee@test.com", "Employee", actualRole, UUID.randomUUID());
        AppUserEntity user = new AppUserEntity();
        user.setRole(actualRole);
        AppUserRepository users = mock(AppUserRepository.class);
        WorkspaceSecurityEventService events = mock(WorkspaceSecurityEventService.class);
        AuthController controller = new AuthController(
                users,
                mock(StaffProfileRepository.class),
                mock(AuditLogService.class),
                mock(AuthSessionService.class),
                mock(FirebaseAuth.class),
                events);
        when(users.findById(userId)).thenReturn(java.util.Optional.of(user));
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getHeader("User-Agent")).thenReturn("test-client");

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> controller.validateWorkspace(
                        principal, new AuthController.WorkspaceRequest(AppRole.ADMIN), request));

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
        assertEquals("WORKSPACE_ROLE_MISMATCH:ADMIN", exception.getReason());
        verify(events).recordPortalMismatch(eq(principal), eq(AppRole.ADMIN), eq("test-client"));
    }

    @Test
    void workspaceMustMatchTheAuthenticatedRoleAndItsRequiredPermission() {
        UUID userId = UUID.randomUUID();
        MarketFlowPrincipal principal = new MarketFlowPrincipal(
                userId, "cashier-fuid", "cashier@test.com", "Cashier", AppRole.CASHIER, UUID.randomUUID());
        AppUserEntity user = new AppUserEntity();
        user.setRole(AppRole.CASHIER);
        AppUserRepository users = mock(AppUserRepository.class);
        StaffProfileRepository profiles = mock(StaffProfileRepository.class);
        AuthController controller = new AuthController(
                users, profiles, mock(AuditLogService.class), mock(AuthSessionService.class),
                mock(FirebaseAuth.class), mock(WorkspaceSecurityEventService.class));
        when(users.findById(userId)).thenReturn(java.util.Optional.of(user));
        when(profiles.findByAppUserId(userId)).thenReturn(java.util.Optional.empty());

        AuthController.CurrentUserResponse response = controller.validateWorkspace(
                principal,
                new AuthController.WorkspaceRequest(AppRole.CASHIER),
                mock(HttpServletRequest.class));

        assertEquals("CASHIER", response.role());
        assertEquals(userId, response.id());
    }

    @Test
    void administratorCanOpenTheAdministratorWorkspaceWithDatabasePermissions() {
        UUID userId = UUID.randomUUID();
        MarketFlowPrincipal principal = new MarketFlowPrincipal(
                userId, "admin-fuid", "admin@test.com", "Administrator", AppRole.ADMIN, UUID.randomUUID());
        AppUserEntity user = new AppUserEntity();
        user.setRole(AppRole.ADMIN);
        AppUserRepository users = mock(AppUserRepository.class);
        StaffProfileRepository profiles = mock(StaffProfileRepository.class);
        AuthController controller = new AuthController(
                users, profiles, mock(AuditLogService.class), mock(AuthSessionService.class),
                mock(FirebaseAuth.class), mock(WorkspaceSecurityEventService.class));
        when(users.findById(userId)).thenReturn(java.util.Optional.of(user));
        when(profiles.findByAppUserId(userId)).thenReturn(java.util.Optional.empty());

        AuthController.CurrentUserResponse response = controller.validateWorkspace(
                principal,
                new AuthController.WorkspaceRequest(AppRole.ADMIN),
                mock(HttpServletRequest.class));

        assertEquals("ADMIN", response.role());
        assertTrue(response.permissions().contains("SETTINGS_MANAGE"));
    }
}
