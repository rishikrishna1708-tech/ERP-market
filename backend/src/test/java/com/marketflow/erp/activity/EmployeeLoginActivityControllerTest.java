package com.marketflow.erp.activity;

import com.marketflow.erp.audit.AuditLogService;
import com.marketflow.erp.security.AuthSessionService;
import com.marketflow.erp.security.MarketFlowPrincipal;
import com.marketflow.erp.users.AppRole;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class EmployeeLoginActivityControllerTest {

    @Test
    void formatDurationProducesReadableStrings() {
        assertEquals("Less than 1 minute", EmployeeLoginActivityController.formatDuration(0));
        assertEquals("Less than 1 minute", EmployeeLoginActivityController.formatDuration(45));
        assertEquals("1 minute", EmployeeLoginActivityController.formatDuration(60));
        assertEquals("25 minutes", EmployeeLoginActivityController.formatDuration(25 * 60));
        assertEquals("1 hour", EmployeeLoginActivityController.formatDuration(60 * 60));
        assertEquals("1 hour 20 minutes", EmployeeLoginActivityController.formatDuration(80 * 60));
        assertEquals("3 hours 15 minutes", EmployeeLoginActivityController.formatDuration(195 * 60));
    }

    @Test
    void managerFilterAlwaysExcludesAdminSessions() {
        var filter = EmployeeLoginActivityController.buildFilter(
                true, "7d", null, null, null, "ACTIVE", null, "cashier");
        assertTrue(filter.whereSql().contains("role IS DISTINCT FROM 'ADMIN'"));
        assertTrue(filter.whereSql().contains("UPPER(session_status) = ?"));
    }

    @Test
    void managerCannotFilterByAdminRole() {
        assertThrows(ResponseStatusException.class, () ->
                EmployeeLoginActivityController.assertRoleFilterAllowed(true, "ADMIN"));
        assertDoesNotThrow(() ->
                EmployeeLoginActivityController.assertRoleFilterAllowed(true, "CASHIER"));
        assertDoesNotThrow(() ->
                EmployeeLoginActivityController.assertRoleFilterAllowed(false, "ADMIN"));
    }

    @Test
    void managerCannotRevokeAdministratorSession() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        AuthSessionService sessions = mock(AuthSessionService.class);
        AuditLogService auditLog = mock(AuditLogService.class);
        EmployeeLoginActivityController controller = new EmployeeLoginActivityController(jdbc, sessions, auditLog);

        UUID targetSessionId = UUID.randomUUID();
        MarketFlowPrincipal manager = new MarketFlowPrincipal(
                UUID.randomUUID(), "mgr-uid", "mgr@store.in", "Store Manager", AppRole.MANAGER, UUID.randomUUID());

        when(sessions.findSessionOwnerRole(targetSessionId)).thenReturn(Optional.of("ADMIN"));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () ->
                controller.revokeSession(targetSessionId, null, manager));
        assertEquals(403, ex.getStatusCode().value());
        verify(sessions, never()).revokeSession(any(), any(), any());
        verify(auditLog).record(eq(manager.userId()), eq("UNAUTHORIZED_ADMIN_SESSION_REVOKE_ATTEMPT"),
                eq("AUTH"), eq(targetSessionId), isNull(), anyMap());
    }

    @Test
    void cashierCannotRevokeAnySession() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        AuthSessionService sessions = mock(AuthSessionService.class);
        AuditLogService auditLog = mock(AuditLogService.class);
        EmployeeLoginActivityController controller = new EmployeeLoginActivityController(jdbc, sessions, auditLog);

        MarketFlowPrincipal cashier = new MarketFlowPrincipal(
                UUID.randomUUID(), "csr-uid", "csr@store.in", "Cashier", AppRole.CASHIER, UUID.randomUUID());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () ->
                controller.revokeSession(UUID.randomUUID(), null, cashier));
        assertEquals(403, ex.getStatusCode().value());
    }

    @Test
    void adminCanRevokeActiveEmployeeSession() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        AuthSessionService sessions = mock(AuthSessionService.class);
        AuditLogService auditLog = mock(AuditLogService.class);
        EmployeeLoginActivityController controller = new EmployeeLoginActivityController(jdbc, sessions, auditLog);

        UUID targetSessionId = UUID.randomUUID();
        MarketFlowPrincipal admin = new MarketFlowPrincipal(
                UUID.randomUUID(), "adm-uid", "adm@store.in", "Admin", AppRole.ADMIN, UUID.randomUUID());

        when(sessions.findSessionOwnerRole(targetSessionId)).thenReturn(Optional.of("CASHIER"));
        when(sessions.revokeSession(targetSessionId, admin.userId(), "ADMIN_FORCE_LOGOUT")).thenReturn(true);

        var res = controller.revokeSession(targetSessionId, null, admin);
        assertTrue(res.revoked());
        assertEquals("ADMIN_FORCE_LOGOUT", res.reason());
    }
}
