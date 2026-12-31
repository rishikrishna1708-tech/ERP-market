package com.marketflow.erp.security;

import com.google.firebase.auth.FirebaseToken;
import com.marketflow.erp.audit.AuditLogService;
import com.marketflow.erp.users.AppUserEntity;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/** Tracks a Firebase-authenticated browser session in the existing app_user_sessions table. */
@Service
public class AuthSessionService {
    private static final long IDLE_TIMEOUT_SECONDS = 30 * 60;
    private static final long ABSOLUTE_TIMEOUT_SECONDS = 12 * 60 * 60;

    private final JdbcTemplate jdbc;
    private final AuditLogService auditLog;

    public AuthSessionService(JdbcTemplate jdbc, AuditLogService auditLog) {
        this.jdbc = jdbc;
        this.auditLog = auditLog;
    }

    @Transactional
    public UUID registerOrTouch(AppUserEntity user, FirebaseToken token, HttpServletRequest request) {
        long authTime = authTime(token.getClaims());
        if (authTime <= 0) return null;

        Instant now = Instant.now();
        Instant startedAt = Instant.ofEpochSecond(authTime);
        UUID sessionId = UUID.nameUUIDFromBytes((token.getUid() + ":" + authTime).getBytes(StandardCharsets.UTF_8));

        SessionState existing = jdbc.query(
                "SELECT started_at, last_seen_at, ended_at FROM public.app_user_sessions WHERE session_id = ?",
                rs -> rs.next() ? new SessionState(
                        rs.getTimestamp("started_at").toInstant(),
                        rs.getTimestamp("last_seen_at").toInstant(),
                        rs.getTimestamp("ended_at") == null ? null : rs.getTimestamp("ended_at").toInstant()) : null,
                sessionId);

        if (existing == null) {
            if (startedAt.isAfter(now.plusSeconds(60)) || startedAt.isBefore(now.minusSeconds(ABSOLUTE_TIMEOUT_SECONDS))) {
                return null;
            }
            int inserted = jdbc.update(
                    "INSERT INTO public.app_user_sessions " +
                            "(session_id, user_id, started_at, last_seen_at, ip_address, user_agent) " +
                            "VALUES (?, ?, ?, NOW(), ?::inet, ?) ON CONFLICT (session_id) DO NOTHING",
                    sessionId, user.getId(), java.sql.Timestamp.from(startedAt), clientIp(request), userAgent(request));
            if (inserted == 1) {
                jdbc.update("UPDATE public.app_users SET last_login_at = NOW() WHERE id = ?", user.getId());
                auditLog.record(user.getId(), "USER_LOGIN", "AUTH", user.getId(), null,
                        Map.of("role", user.getRole().name(), "sessionId", sessionId.toString()));
                return sessionId;
            }
            existing = jdbc.query(
                    "SELECT started_at, last_seen_at, ended_at FROM public.app_user_sessions WHERE session_id = ?",
                    rs -> rs.next() ? new SessionState(
                            rs.getTimestamp("started_at").toInstant(),
                            rs.getTimestamp("last_seen_at").toInstant(),
                            rs.getTimestamp("ended_at") == null ? null : rs.getTimestamp("ended_at").toInstant()) : null,
                    sessionId);
            if (existing == null) return null;
        }

        boolean expired = existing.endedAt() != null
                || existing.startedAt().isBefore(now.minusSeconds(ABSOLUTE_TIMEOUT_SECONDS))
                || existing.lastSeenAt().isBefore(now.minusSeconds(IDLE_TIMEOUT_SECONDS));
        if (expired) {
            jdbc.update(
                    "UPDATE public.app_user_sessions SET ended_at = COALESCE(ended_at, " +
                            "CASE WHEN last_seen_at < NOW() - INTERVAL '30 minutes' THEN last_seen_at + INTERVAL '30 minutes' ELSE started_at + INTERVAL '12 hours' END), " +
                            "end_reason = COALESCE(end_reason, CASE WHEN last_seen_at < NOW() - INTERVAL '30 minutes' THEN 'IDLE_TIMEOUT' ELSE 'SESSION_EXPIRED' END) WHERE session_id = ?",
                    sessionId);
            return null;
        }

        if ("true".equalsIgnoreCase(request.getHeader("X-MarketFlow-User-Activity"))) {
            jdbc.update(
                    "UPDATE public.app_user_sessions SET last_seen_at = NOW(), ip_address = COALESCE(?::inet, ip_address), " +
                            "user_agent = COALESCE(?, user_agent) WHERE session_id = ? AND ended_at IS NULL",
                    clientIp(request), userAgent(request), sessionId);
        }
        return sessionId;
    }

    @Transactional
    public void endSession(UUID sessionId, UUID userId, String reason) {
        jdbc.update(
                "UPDATE public.app_user_sessions SET ended_at = COALESCE(ended_at, " +
                        "CASE WHEN ? = 'IDLE_TIMEOUT' THEN LEAST(NOW(), last_seen_at + INTERVAL '30 minutes') ELSE NOW() END), " +
                        "end_reason = COALESCE(end_reason, ?) WHERE session_id = ? AND user_id = ?",
                reason,
                reason, sessionId, userId);
    }

    @Transactional
    public void endAllSessions(UUID userId, String reason) {
        jdbc.update(
                "UPDATE public.app_user_sessions SET ended_at = NOW(), end_reason = ? " +
                        "WHERE user_id = ? AND ended_at IS NULL",
                reason, userId);
    }

    @Transactional
    public boolean revokeSession(UUID sessionId, UUID actorUserId, String reason) {
        String safeReason = (reason == null || reason.isBlank()) ? "ADMIN_FORCE_LOGOUT" : reason.trim();
        int updated = jdbc.update(
                "UPDATE public.app_user_sessions SET ended_at = NOW(), end_reason = ? " +
                        "WHERE session_id = ? AND ended_at IS NULL",
                safeReason, sessionId);
        if (updated == 1) {
            auditLog.record(actorUserId, "SESSION_REVOKED", "AUTH", sessionId, null,
                    Map.of("sessionId", sessionId.toString(), "reason", safeReason));
            return true;
        }
        return false;
    }

    @Transactional
    public java.util.Optional<String> findSessionOwnerRole(UUID sessionId) {
        return jdbc.query(
                "SELECT u.role FROM public.app_user_sessions s JOIN public.app_users u ON u.id = s.user_id WHERE s.session_id = ?",
                rs -> rs.next() ? java.util.Optional.ofNullable(rs.getString("role")) : java.util.Optional.empty(),
                sessionId);
    }

    @Transactional
    public void recordVerifiedIdentityFailure(FirebaseToken token, HttpServletRequest request, String failureCode) {
        String email = token.getEmail();
        jdbc.update(
                "INSERT INTO public.auth_login_attempts " +
                        "(attempted_email_masked, failure_code, source, ip_address, user_agent) " +
                        "VALUES (?, ?, 'BACKEND_IDENTITY_RESOLUTION', ?::inet, ?)",
                maskEmail(email), failureCode, clientIp(request), userAgent(request));
    }

    private String maskEmail(String email) {
        if (email == null || email.isBlank() || !email.contains("@")) return "unknown";
        String[] parts = email.split("@", 2);
        String local = parts[0];
        return (local.isEmpty() ? "*" : local.substring(0, 1) + "***") + "@" + parts[1];
    }

    @Transactional
    public void recordInvalidTokenRequest(HttpServletRequest request) {
        jdbc.update(
                "INSERT INTO public.auth_login_attempts " +
                        "(attempted_email_masked, failure_code, source, ip_address, user_agent) " +
                        "VALUES ('unknown', 'INVALID_OR_REVOKED_ID_TOKEN', 'BACKEND_TOKEN_VERIFICATION', ?::inet, ?)",
                clientIp(request), userAgent(request));
    }

    private long authTime(Map<String, Object> claims) {
        Object value = claims.get("auth_time");
        return value instanceof Number number ? number.longValue() : 0L;
    }

    private String clientIp(HttpServletRequest request) {
        String ip = request.getRemoteAddr();
        return ip == null || ip.isBlank() ? null : ip;
    }

    private String userAgent(HttpServletRequest request) {
        String value = request.getHeader("User-Agent");
        return value == null || value.isBlank() ? null : value;
    }

    private record SessionState(Instant startedAt, Instant lastSeenAt, Instant endedAt) { }
}
