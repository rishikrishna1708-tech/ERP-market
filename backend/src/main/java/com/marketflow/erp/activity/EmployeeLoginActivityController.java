package com.marketflow.erp.activity;

import com.marketflow.erp.audit.AuditLogService;
import com.marketflow.erp.security.AuthSessionService;
import com.marketflow.erp.security.MarketFlowPrincipal;
import com.marketflow.erp.users.AppRole;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;

@RestController
@RequestMapping("/api/v1/auth/activity")
@PreAuthorize("hasAuthority('PERM_SESSION_ACTIVITY_VIEW')")
public class EmployeeLoginActivityController {
    private static final ZoneId STORE_ZONE = ZoneId.of("Asia/Kolkata");
    private static final DateTimeFormatter IST_FORMATTER =
            DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a").withZone(STORE_ZONE);

    private static final String ACTIVITY_BASE_CTE = """
            SELECT
                s.session_id::text AS event_id,
                'SUCCESSFUL_LOGIN'::text AS event_type,
                u.id AS user_id,
                sp.employee_code,
                u.display_name,
                u.email,
                u.role,
                s.started_at AS occurred_at,
                s.started_at,
                s.last_seen_at,
                s.ended_at,
                GREATEST(0, EXTRACT(EPOCH FROM (
                    CASE
                        WHEN s.ended_at IS NOT NULL THEN s.ended_at
                        WHEN s.last_seen_at < NOW() - INTERVAL '30 minutes'
                            THEN LEAST(NOW(), s.last_seen_at + INTERVAL '30 minutes')
                        WHEN s.started_at < NOW() - INTERVAL '12 hours'
                            THEN LEAST(NOW(), s.started_at + INTERVAL '12 hours')
                        ELSE NOW()
                    END - s.started_at
                )))::bigint AS duration_seconds,
                CASE
                    WHEN s.ended_at IS NOT NULL AND s.end_reason IN ('ADMIN_FORCE_LOGOUT', 'SESSION_REVOKED', 'ACCOUNT_DISABLED') THEN 'REVOKED'
                    WHEN s.ended_at IS NOT NULL THEN 'ENDED'
                    WHEN s.started_at < NOW() - INTERVAL '12 hours' OR s.last_seen_at < NOW() - INTERVAL '30 minutes' THEN 'EXPIRED'
                    ELSE 'ACTIVE'
                END AS session_status,
                s.end_reason AS logout_reason,
                host(s.ip_address) AS ip_address,
                s.user_agent,
                NULL::text AS failure_code,
                'VERIFIED_FIREBASE_SESSION'::text AS source
            FROM public.app_user_sessions s
            JOIN public.app_users u ON u.id = s.user_id
            LEFT JOIN public.staff_profiles sp ON sp.app_user_id = u.id
            UNION ALL
            SELECT
                a.id::text AS event_id,
                'FAILED_AUTH_REQUEST'::text AS event_type,
                u.id AS user_id,
                sp.employee_code,
                u.display_name,
                COALESCE(u.email, a.attempted_email_masked) AS email,
                u.role,
                a.attempted_at AS occurred_at,
                NULL::timestamptz AS started_at,
                NULL::timestamptz AS last_seen_at,
                NULL::timestamptz AS ended_at,
                0::bigint AS duration_seconds,
                'FAILED'::text AS session_status,
                NULL::text AS logout_reason,
                host(a.ip_address) AS ip_address,
                a.user_agent,
                a.failure_code,
                a.source
            FROM public.auth_login_attempts a
            LEFT JOIN public.app_users u ON u.id = a.user_id
            LEFT JOIN public.staff_profiles sp ON sp.app_user_id = u.id
            WHERE a.source IN ('BACKEND_TOKEN_VERIFICATION', 'BACKEND_IDENTITY_RESOLUTION')
            """;

    private final JdbcTemplate jdbc;
    private final AuthSessionService sessions;
    private final AuditLogService auditLog;

    public EmployeeLoginActivityController(JdbcTemplate jdbc, AuthSessionService sessions, AuditLogService auditLog) {
        this.jdbc = jdbc;
        this.sessions = sessions;
        this.auditLog = auditLog;
    }

    @GetMapping
    public ActivityPage list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size,
            @RequestParam(required = false) String preset,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String logoutReason,
            @RequestParam(required = false) String search,
            @AuthenticationPrincipal MarketFlowPrincipal principal) {

        boolean managerView = isManagerView(principal);
        assertRoleFilterAllowed(managerView, role);

        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 100));
        int offset = safePage * safeSize;

        FilterClause filter = buildFilter(managerView, preset, from, to, role, status, logoutReason, search);
        String fromSql = " FROM (" + ACTIVITY_BASE_CTE + ") activity" + filter.whereSql();

        Long total = jdbc.queryForObject("SELECT COUNT(*)" + fromSql, Long.class, filter.params().toArray());
        List<Object> queryParams = new ArrayList<>(filter.params());
        queryParams.add(safeSize);
        queryParams.add(offset);

        List<LoginActivityEvent> events = jdbc.query(
                "SELECT event_id, event_type, user_id, employee_code, display_name, email, role, " +
                        "occurred_at, started_at, last_seen_at, ended_at, duration_seconds, " +
                        "session_status, logout_reason, ip_address, user_agent, failure_code, source" +
                        fromSql + " ORDER BY occurred_at DESC LIMIT ? OFFSET ?",
                (rs, rowNum) -> {
                    long durationSeconds = rs.getLong("duration_seconds");
                    return new LoginActivityEvent(
                            rs.getString("event_id"),
                            rs.getString("event_type"),
                            rs.getObject("user_id", UUID.class),
                            rs.getString("employee_code"),
                            rs.getString("display_name"),
                            rs.getString("email"),
                            rs.getString("role"),
                            toInstant(rs.getTimestamp("occurred_at")),
                            toInstant(rs.getTimestamp("started_at")),
                            toInstant(rs.getTimestamp("last_seen_at")),
                            toInstant(rs.getTimestamp("ended_at")),
                            durationSeconds,
                            "SUCCESSFUL_LOGIN".equals(rs.getString("event_type")) ? formatDuration(durationSeconds) : "—",
                            rs.getString("session_status"),
                            rs.getString("logout_reason"),
                            rs.getString("ip_address"),
                            rs.getString("user_agent"),
                            rs.getString("failure_code"),
                            rs.getString("source")
                    );
                },
                queryParams.toArray()
        );

        long count = total == null ? 0 : total;
        long pages = count == 0 ? 0 : (count + safeSize - 1) / safeSize;
        return new ActivityPage(events, count, (int) pages, safePage, safeSize, safePage == 0, safePage + 1 >= pages);
    }

    @GetMapping("/summary")
    public SessionSummary summary(@AuthenticationPrincipal MarketFlowPrincipal principal) {
        boolean managerView = isManagerView(principal);
        // Strictly exclude ADMIN sessions from every Manager summary metric.
        String privacyClause = managerView ? " AND u.role IS DISTINCT FROM 'ADMIN'" : "";
        LocalDate todayIst = LocalDate.now(STORE_ZONE);
        Timestamp startOfToday = Timestamp.from(todayIst.atStartOfDay(STORE_ZONE).toInstant());
        Timestamp startOfTomorrow = Timestamp.from(todayIst.plusDays(1).atStartOfDay(STORE_ZONE).toInstant());

        Map<String, Object> row = jdbc.queryForMap(
                "SELECT " +
                        "COUNT(DISTINCT s.user_id) FILTER (WHERE s.ended_at IS NULL AND s.started_at >= NOW() - INTERVAL '12 hours' AND s.last_seen_at >= NOW() - INTERVAL '30 minutes') AS active_employees, " +
                        "COUNT(*) FILTER (WHERE s.ended_at IS NULL AND s.started_at >= NOW() - INTERVAL '12 hours' AND s.last_seen_at >= NOW() - INTERVAL '30 minutes') AS active_sessions, " +
                        "COUNT(*) FILTER (WHERE s.started_at >= ? AND s.started_at < ?) AS today_logins, " +
                        "COUNT(*) FILTER (WHERE s.ended_at >= ? AND s.ended_at < ?) AS today_logouts, " +
                        "COALESCE(SUM(GREATEST(0, EXTRACT(EPOCH FROM (" +
                        "CASE WHEN s.ended_at IS NOT NULL THEN s.ended_at " +
                        "WHEN s.last_seen_at < NOW() - INTERVAL '30 minutes' THEN LEAST(NOW(), s.last_seen_at + INTERVAL '30 minutes') " +
                        "WHEN s.started_at < NOW() - INTERVAL '12 hours' THEN LEAST(NOW(), s.started_at + INTERVAL '12 hours') " +
                        "ELSE NOW() END - s.started_at)))), 0)::bigint AS total_duration_seconds, " +
                        "COUNT(*) FILTER (WHERE s.end_reason = 'IDLE_TIMEOUT') AS idle_timeout_sessions, " +
                        "COUNT(*) FILTER (WHERE s.end_reason IN ('ADMIN_FORCE_LOGOUT', 'SESSION_REVOKED', 'ACCOUNT_DISABLED')) AS revoked_sessions " +
                        "FROM public.app_user_sessions s JOIN public.app_users u ON u.id = s.user_id " +
                        "WHERE 1 = 1" + privacyClause,
                startOfToday, startOfTomorrow, startOfToday, startOfTomorrow
        );

        long totalDurationSeconds = toLong(row.get("total_duration_seconds"));
        return new SessionSummary(
                toLong(row.get("active_employees")),
                toLong(row.get("active_sessions")),
                toLong(row.get("today_logins")),
                toLong(row.get("today_logouts")),
                totalDurationSeconds,
                formatDuration(totalDurationSeconds),
                toLong(row.get("idle_timeout_sessions")),
                toLong(row.get("revoked_sessions")),
                managerView ? "TEAM_NON_ADMIN" : "ALL_AUTHORIZED"
        );
    }

    @PostMapping("/sessions/{sessionId}/revoke")
    public RevokeSessionResponse revokeSession(
            @PathVariable UUID sessionId,
            @RequestBody(required = false) RevokeRequest request,
            @AuthenticationPrincipal MarketFlowPrincipal principal) {
        if (principal == null || (principal.role() != AppRole.ADMIN && principal.role() != AppRole.MANAGER)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not authorized to revoke sessions.");
        }
        if (sessionId.equals(principal.sessionId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Use Log Out Now to end your own active session.");
        }

        Optional<String> ownerRoleOpt = sessions.findSessionOwnerRole(sessionId);
        if (ownerRoleOpt.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found.");
        }
        String ownerRole = ownerRoleOpt.get();
        if (principal.role() == AppRole.MANAGER && "ADMIN".equalsIgnoreCase(ownerRole)) {
            // Strict Administrator privacy: Manager must never revoke or inspect Administrator sessions.
            auditLog.record(principal.userId(), "UNAUTHORIZED_ADMIN_SESSION_REVOKE_ATTEMPT", "AUTH",
                    sessionId, null, Map.of("actorRole", principal.role().name()));
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not authorized to access or revoke this session.");
        }

        String reason = request != null && request.reason() != null && !request.reason().isBlank()
                ? request.reason().trim()
                : (principal.role() == AppRole.ADMIN ? "ADMIN_FORCE_LOGOUT" : "SESSION_REVOKED");
        boolean revoked = sessions.revokeSession(sessionId, principal.userId(), reason);
        return new RevokeSessionResponse(sessionId, revoked, reason);
    }

    @GetMapping(value = "/export", produces = "text/csv")
    public ResponseEntity<byte[]> exportCsv(
            @RequestParam(required = false) String preset,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String logoutReason,
            @RequestParam(required = false) String search,
            @AuthenticationPrincipal MarketFlowPrincipal principal) {

        boolean managerView = isManagerView(principal);
        assertRoleFilterAllowed(managerView, role);
        FilterClause filter = buildFilter(managerView, preset, from, to, role, status, logoutReason, search);

        String fromSql = " FROM (" + ACTIVITY_BASE_CTE + ") activity" + filter.whereSql();
        List<String> rows = new ArrayList<>();
        rows.add("Employee ID,Employee Name,Email,Role,Event Type,Login Time (IST),Last Activity (IST),Logout Time (IST),Authenticated Session Duration,Status,Logout Reason,IP Address");

        jdbc.query(
                "SELECT employee_code, display_name, email, role, event_type, started_at, last_seen_at, ended_at, " +
                        "duration_seconds, session_status, logout_reason, failure_code, ip_address" +
                        fromSql + " ORDER BY occurred_at DESC LIMIT 2000",
                rs -> {
                    long dur = rs.getLong("duration_seconds");
                    String eventType = rs.getString("event_type");
                    String reason = rs.getString("logout_reason");
                    if (reason == null) reason = rs.getString("failure_code");
                    rows.add(String.join(",",
                            csv(rs.getString("employee_code")),
                            csv(rs.getString("display_name")),
                            csv(rs.getString("email")),
                            csv(rs.getString("role")),
                            csv(eventType),
                            csv(formatIst(rs.getTimestamp("started_at"))),
                            csv(formatIst(rs.getTimestamp("last_seen_at"))),
                            csv(formatIst(rs.getTimestamp("ended_at"))),
                            csv("SUCCESSFUL_LOGIN".equals(eventType) ? formatDuration(dur) : "—"),
                            csv(rs.getString("session_status")),
                            csv(reason),
                            csv(rs.getString("ip_address"))
                    ));
                },
                filter.params().toArray()
        );

        String csvContent = "\uFEFF" + String.join("\n", rows);
        String filename = managerView ? "marketflow-team-session-activity.csv" : "marketflow-employee-session-activity.csv";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(csvContent.getBytes(StandardCharsets.UTF_8));
    }

    static boolean isManagerView(MarketFlowPrincipal principal) {
        return principal != null && principal.role() == AppRole.MANAGER;
    }

    static void assertRoleFilterAllowed(boolean managerView, String role) {
        if (managerView && role != null && "ADMIN".equalsIgnoreCase(role.trim())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Administrator session activity is restricted.");
        }
    }

    static FilterClause buildFilter(
            boolean managerView,
            String preset,
            LocalDate from,
            LocalDate to,
            String role,
            String status,
            String logoutReason,
            String search) {
        List<String> clauses = new ArrayList<>();
        List<Object> params = new ArrayList<>();

        if (managerView) {
            clauses.add("role IS DISTINCT FROM 'ADMIN'");
        }

        LocalDate todayIst = LocalDate.now(STORE_ZONE);
        LocalDate effectiveFrom = from;
        LocalDate effectiveTo = to;
        if (preset != null && !preset.isBlank() && !"custom".equalsIgnoreCase(preset)) {
            switch (preset.toLowerCase(Locale.ROOT)) {
                case "today" -> {
                    effectiveFrom = todayIst;
                    effectiveTo = todayIst;
                }
                case "yesterday" -> {
                    effectiveFrom = todayIst.minusDays(1);
                    effectiveTo = todayIst.minusDays(1);
                }
                case "7d" -> {
                    effectiveFrom = todayIst.minusDays(6);
                    effectiveTo = todayIst;
                }
                case "30d" -> {
                    effectiveFrom = todayIst.minusDays(29);
                    effectiveTo = todayIst;
                }
                case "month" -> {
                    effectiveFrom = todayIst.withDayOfMonth(1);
                    effectiveTo = todayIst;
                }
                default -> { /* ignore unknown preset */ }
            }
        }

        if (effectiveFrom != null) {
            clauses.add("occurred_at >= ?");
            params.add(Timestamp.from(effectiveFrom.atStartOfDay(STORE_ZONE).toInstant()));
        }
        if (effectiveTo != null) {
            clauses.add("occurred_at < ?");
            params.add(Timestamp.from(effectiveTo.plusDays(1).atStartOfDay(STORE_ZONE).toInstant()));
        }
        if (role != null && !role.isBlank() && !"ALL".equalsIgnoreCase(role)) {
            clauses.add("UPPER(COALESCE(role, '')) = ?");
            params.add(role.trim().toUpperCase(Locale.ROOT));
        }
        if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
            clauses.add("UPPER(session_status) = ?");
            params.add(status.trim().toUpperCase(Locale.ROOT));
        }
        if (logoutReason != null && !logoutReason.isBlank() && !"ALL".equalsIgnoreCase(logoutReason)) {
            clauses.add("UPPER(COALESCE(logout_reason, '')) = ?");
            params.add(logoutReason.trim().toUpperCase(Locale.ROOT));
        }
        if (search != null && !search.isBlank()) {
            String pattern = "%" + search.trim() + "%";
            clauses.add("(COALESCE(employee_code, '') ILIKE ? OR COALESCE(display_name, '') ILIKE ? OR COALESCE(email, '') ILIKE ? OR COALESCE(ip_address, '') ILIKE ?)");
            params.add(pattern);
            params.add(pattern);
            params.add(pattern);
            params.add(pattern);
        }

        String whereSql = clauses.isEmpty() ? "" : " WHERE " + String.join(" AND ", clauses);
        return new FilterClause(whereSql, params);
    }

    public static String formatDuration(long totalSeconds) {
        if (totalSeconds <= 0) return "Less than 1 minute";
        long totalMinutes = totalSeconds / 60;
        if (totalMinutes < 1) return "Less than 1 minute";
        long hours = totalMinutes / 60;
        long minutes = totalMinutes % 60;
        if (hours == 0) {
            return minutes == 1 ? "1 minute" : minutes + " minutes";
        }
        String hourPart = hours == 1 ? "1 hour" : hours + " hours";
        if (minutes == 0) return hourPart;
        String minPart = minutes == 1 ? "1 minute" : minutes + " minutes";
        return hourPart + " " + minPart;
    }

    private static Instant toInstant(Timestamp ts) {
        return ts == null ? null : ts.toInstant();
    }

    private static String formatIst(Timestamp ts) {
        return ts == null ? "—" : IST_FORMATTER.format(ts.toInstant());
    }

    private static long toLong(Object value) {
        return value instanceof Number n ? n.longValue() : 0L;
    }

    private static String csv(String value) {
        if (value == null) return "\"\"";
        return "\"" + value.replace("\"", "\"\"") + "\"";
    }

    record FilterClause(String whereSql, List<Object> params) { }

    public record LoginActivityEvent(
            String eventId,
            String eventType,
            UUID userId,
            String employeeCode,
            String displayName,
            String email,
            String role,
            Instant occurredAt,
            Instant startedAt,
            Instant lastSeenAt,
            Instant endedAt,
            long durationSeconds,
            String durationLabel,
            String sessionStatus,
            String logoutReason,
            String ipAddress,
            String userAgent,
            String failureCode,
            String source
    ) { }

    public record ActivityPage(
            List<LoginActivityEvent> content,
            long totalElements,
            int totalPages,
            int number,
            int size,
            boolean first,
            boolean last
    ) { }

    public record SessionSummary(
            long activeEmployees,
            long activeSessions,
            long todayLogins,
            long todayLogouts,
            long totalDurationSeconds,
            String totalDurationLabel,
            long idleTimeoutSessions,
            long revokedSessions,
            String visibilityScope
    ) { }

    public record RevokeRequest(String reason) { }

    public record RevokeSessionResponse(UUID sessionId, boolean revoked, String reason) { }
}
