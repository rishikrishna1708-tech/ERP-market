package com.marketflow.erp.auth;

import com.marketflow.erp.audit.AuditLogService;
import com.marketflow.erp.security.MarketFlowPrincipal;
import com.marketflow.erp.staff.StaffProfileRepository;
import com.marketflow.erp.users.AppRole;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class WorkspaceSecurityEventService {
    private static final int USER_AGENT_MAX_LENGTH = 500;

    private final AuditLogService auditLog;
    private final StaffProfileRepository staffProfiles;
    private final JdbcTemplate jdbc;

    public WorkspaceSecurityEventService(
            AuditLogService auditLog,
            StaffProfileRepository staffProfiles,
            JdbcTemplate jdbc) {
        this.auditLog = auditLog;
        this.staffProfiles = staffProfiles;
        this.jdbc = jdbc;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordPortalMismatch(
            MarketFlowPrincipal principal,
            AppRole requestedPortal,
            String userAgent) {
        String employeeCode = staffProfiles.findByAppUserId(principal.userId())
                .map(profile -> profile.getEmployeeCode())
                .orElse(null);
        String safeUserAgent = userAgent == null ? null : userAgent.substring(0, Math.min(userAgent.length(), USER_AGENT_MAX_LENGTH));

        auditLog.record(principal.userId(), "ROLE_PORTAL_MISMATCH", "AUTH", principal.userId(), null,
                Map.of(
                        "employeeCode", employeeCode == null ? "" : employeeCode,
                        "verifiedRole", principal.role().name(),
                        "requestedPortal", requestedPortal.name(),
                        "accessResult", "BLOCKED",
                        "userAgent", safeUserAgent == null ? "" : safeUserAgent));
    }

    @Transactional(readOnly = true)
    public List<SecurityNotification> recentNotifications(int requestedLimit) {
        int limit = Math.max(1, Math.min(requestedLimit, 50));
        return jdbc.query("""
                WITH portal_events AS (
                    SELECT al.id, al.user_id, u.display_name, u.email,
                           al.entity_id,
                           al.new_values->>'employeeCode' AS employee_code,
                           al.new_values->>'verifiedRole' AS verified_role,
                           al.new_values->>'requestedPortal' AS requested_portal,
                           al.new_values->>'accessResult' AS access_result,
                           al.new_values->>'userAgent' AS user_agent,
                           al.created_at,
                           COUNT(*) OVER (
                               PARTITION BY al.user_id, al.new_values->>'requestedPortal',
                                            date_bin(INTERVAL '5 minutes', al.created_at, TIMESTAMPTZ '2000-01-01 00:00:00+00')
                           ) AS attempt_count,
                           ROW_NUMBER() OVER (
                               PARTITION BY al.user_id, al.new_values->>'requestedPortal',
                                            date_bin(INTERVAL '5 minutes', al.created_at, TIMESTAMPTZ '2000-01-01 00:00:00+00')
                               ORDER BY al.created_at DESC
                           ) AS notification_rank
                    FROM public.audit_logs al
                    LEFT JOIN public.app_users u ON u.id=al.user_id
                    WHERE al.action='ROLE_PORTAL_MISMATCH'
                      AND al.created_at >= NOW() - INTERVAL '30 days'
                )
                SELECT id, entity_id, display_name, email, employee_code, verified_role,
                       requested_portal, access_result, user_agent, created_at, attempt_count
                FROM portal_events
                WHERE notification_rank=1
                ORDER BY created_at DESC
                LIMIT ?
                """, (rs, rowNum) -> {
            Timestamp createdAt = rs.getTimestamp("created_at");
            return new SecurityNotification(
                    rs.getObject("id", UUID.class),
                    rs.getObject("entity_id", UUID.class),
                    rs.getString("display_name"),
                    rs.getString("email"),
                    rs.getString("employee_code"),
                    rs.getString("verified_role"),
                    rs.getString("requested_portal"),
                    rs.getString("access_result"),
                    rs.getString("user_agent"),
                    createdAt == null ? null : createdAt.toInstant(),
                    rs.getLong("attempt_count"));
        }, limit);
    }

    public record SecurityNotification(
            UUID eventId,
            UUID userId,
            String employeeName,
            String email,
            String employeeCode,
            String verifiedRole,
            String requestedPortal,
            String accessResult,
            String userAgent,
            Instant occurredAt,
            long attemptsInFiveMinutes) { }
}
