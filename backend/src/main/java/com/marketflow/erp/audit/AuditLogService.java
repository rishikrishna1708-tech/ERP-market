package com.marketflow.erp.audit;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class AuditLogService {
    private final JdbcTemplate jdbc;

    public AuditLogService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void record(UUID actorUserId, String action, String entityType, UUID entityId,
                       Map<String, Object> oldValues, Map<String, Object> newValues) {
        String oldJson = toJson(oldValues);
        String newJson = toJson(newValues);
        String ip = resolveClientIp();

        jdbc.update(
                "INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, old_values, new_values, ip_address) " +
                        "VALUES (?, ?, ?, ?, ?::jsonb, ?::jsonb, ?::inet)",
                actorUserId,
                action,
                entityType,
                entityId,
                oldJson,
                newJson,
                ip
        );
    }

    public Page<AuditLogResponse> list(UUID userId, String action, String entityType, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 100));
        int offset = safePage * safeSize;

        StringBuilder where = new StringBuilder(" WHERE 1=1 ");
        List<Object> params = new ArrayList<>();
        if (userId != null) {
            where.append(" AND (al.user_id = ? OR al.entity_id = ?) ");
            params.add(userId);
            params.add(userId);
        }
        if (action != null && !action.isBlank()) {
            where.append(" AND UPPER(al.action) LIKE ? ");
            params.add("%" + action.trim().toUpperCase() + "%");
        }
        if (entityType != null && !entityType.isBlank()) {
            where.append(" AND UPPER(al.entity_type) = ? ");
            params.add(entityType.trim().toUpperCase());
        }

        Long total = jdbc.queryForObject(
                "SELECT COUNT(*) FROM public.audit_logs al " + where,
                Long.class,
                params.toArray()
        );
        long totalCount = total == null ? 0L : total;

        List<Object> queryParams = new ArrayList<>(params);
        queryParams.add(safeSize);
        queryParams.add(offset);

        List<AuditLogResponse> rows = jdbc.query(
                "SELECT al.id, al.user_id, u.display_name, u.email, u.role, al.action, al.entity_type, " +
                        "al.entity_id, al.old_values::text, al.new_values::text, host(al.ip_address), al.created_at " +
                        "FROM public.audit_logs al " +
                        "LEFT JOIN public.app_users u ON u.id = al.user_id " +
                        where +
                        "ORDER BY al.created_at DESC LIMIT ? OFFSET ?",
                (rs, rowNum) -> {
                    Timestamp ts = rs.getTimestamp("created_at");
                    return new AuditLogResponse(
                            rs.getObject("id", UUID.class),
                            rs.getObject("user_id", UUID.class),
                            rs.getString("display_name"),
                            rs.getString("email"),
                            rs.getString("role"),
                            rs.getString("action"),
                            rs.getString("entity_type"),
                            rs.getObject("entity_id", UUID.class),
                            rs.getString("old_values"),
                            rs.getString("new_values"),
                            rs.getString("host"),
                            ts == null ? null : ts.toInstant()
                    );
                },
                queryParams.toArray()
        );

        return new PageImpl<>(rows, PageRequest.of(safePage, safeSize), totalCount);
    }

    private String toJson(Map<String, Object> map) {
        if (map == null || map.isEmpty()) {
            return null;
        }
        StringBuilder sb = new StringBuilder("{");
        Iterator<Map.Entry<String, Object>> it = map.entrySet().iterator();
        while (it.hasNext()) {
            Map.Entry<String, Object> entry = it.next();
            sb.append('"').append(escapeJson(entry.getKey())).append("\":");
            Object val = entry.getValue();
            if (val == null) {
                sb.append("null");
            } else if (val instanceof Number || val instanceof Boolean) {
                sb.append(val);
            } else {
                sb.append('"').append(escapeJson(String.valueOf(val))).append('"');
            }
            if (it.hasNext()) {
                sb.append(',');
            }
        }
        sb.append('}');
        return sb.toString();
    }

    private String escapeJson(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\n", "\\n")
                .replace("\r", "\\r")
                .replace("\t", "\\t");
    }

    private String resolveClientIp() {
        var attributes = RequestContextHolder.getRequestAttributes();
        if (!(attributes instanceof ServletRequestAttributes servletAttributes)) {
            return null;
        }
        String candidate = servletAttributes.getRequest().getRemoteAddr();
        if (candidate == null || candidate.isBlank()) {
            return null;
        }
        // Strip IPv6 zone ID if present (e.g. %eth0)
        int zoneIdx = candidate.indexOf('%');
        return zoneIdx > 0 ? candidate.substring(0, zoneIdx) : candidate;
    }
}
