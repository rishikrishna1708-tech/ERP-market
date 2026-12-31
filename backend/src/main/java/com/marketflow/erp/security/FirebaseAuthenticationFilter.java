package com.marketflow.erp.security;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;
import com.marketflow.erp.users.AppRole;
import com.marketflow.erp.users.AppUserEntity;
import com.marketflow.erp.users.AppUserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.CannotCreateTransactionException;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Component
public class FirebaseAuthenticationFilter extends OncePerRequestFilter {
    private static final Logger logger = LoggerFactory.getLogger(FirebaseAuthenticationFilter.class);

    private final FirebaseAuth firebaseAuth;
    private final AppUserResolver userResolver;
    private final AppUserRepository userRepository;
    private final AuthSessionService sessions;

    public FirebaseAuthenticationFilter(FirebaseAuth firebaseAuth, AppUserResolver userResolver, AppUserRepository userRepository, AuthSessionService sessions) {
        this.firebaseAuth = firebaseAuth;
        this.userResolver = userResolver;
        this.userRepository = userRepository;
        this.sessions = sessions;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getServletPath();
        return "OPTIONS".equalsIgnoreCase(request.getMethod())
                || path.equals("/api/v1/health")
                || path.startsWith("/actuator/health");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header == null || !header.startsWith("Bearer ")) {
            chain.doFilter(request, response);
            return;
        }

        String idToken = header.substring(7).trim();
        if (idToken.isEmpty()) {
            writeError(response, HttpServletResponse.SC_UNAUTHORIZED, "INVALID_TOKEN", "Bearer token is empty.");
            return;
        }

        FirebaseToken decoded;
        try {
            decoded = firebaseAuth.verifyIdToken(idToken, true);
        } catch (FirebaseAuthException | IllegalArgumentException exception) {
            SecurityContextHolder.clearContext();
            try { sessions.recordInvalidTokenRequest(request); } catch (RuntimeException ignored) { /* Authentication failure must not be masked by monitoring failure. */ }
            writeError(response, HttpServletResponse.SC_UNAUTHORIZED, "INVALID_TOKEN", "The Firebase ID token is invalid, expired or revoked.");
            return;
        }

        AppUserEntity user;
        try {
            user = userResolver.resolve(decoded);
        } catch (UserProvisioningException exception) {
            SecurityContextHolder.clearContext();
            try { sessions.recordVerifiedIdentityFailure(decoded, request, "USER_NOT_PROVISIONED"); } catch (RuntimeException ignored) { /* Monitoring must not mask the auth result. */ }
            writeError(response, HttpServletResponse.SC_FORBIDDEN, "USER_NOT_PROVISIONED", exception.getMessage());
            return;
        } catch (DataAccessException | CannotCreateTransactionException exception) {
            SecurityContextHolder.clearContext();
            logger.error("Database failure resolving verified Firebase identity for {}", request.getServletPath(), exception);
            writeError(response, HttpServletResponse.SC_SERVICE_UNAVAILABLE, "AUTH_DATABASE_UNAVAILABLE",
                    "MarketFlow could not connect to the account database. Please retry.");
            return;
        }

        // Check if user is disabled - prevent further API access
        if (!user.isActive()) {
            sessions.endAllSessions(user.getId(), "ACCOUNT_DISABLED");
            SecurityContextHolder.clearContext();
            writeError(response, HttpServletResponse.SC_FORBIDDEN, "USER_DISABLED", "This account is disabled. Contact the administrator.");
            return;
        }

        Object passwordChangeRequired = decoded.getClaims().get("passwordChangeRequired");
        String servletPath = request.getServletPath();
        boolean passwordChangeCompletion = "/api/v1/auth/password-change-complete".equals(servletPath);
        if (Boolean.TRUE.equals(passwordChangeRequired) && !passwordChangeCompletion) {
            SecurityContextHolder.clearContext();
            writeError(response, HttpServletResponse.SC_FORBIDDEN, "PASSWORD_CHANGE_REQUIRED",
                    "Change your temporary password before accessing MarketFlow.");
            return;
        }

        java.util.UUID sessionId;
        try {
            sessionId = sessions.registerOrTouch(user, decoded, request);
        } catch (DataAccessException | CannotCreateTransactionException exception) {
            SecurityContextHolder.clearContext();
            logger.error("Database failure persisting authenticated session for {}", request.getServletPath(), exception);
            writeError(response, HttpServletResponse.SC_SERVICE_UNAVAILABLE, "AUTH_SESSION_PERSISTENCE_FAILED",
                    "MarketFlow could not persist the authenticated session. Please retry.");
            return;
        }
        if (sessionId == null) {
            SecurityContextHolder.clearContext();
            writeError(response, HttpServletResponse.SC_UNAUTHORIZED, "SESSION_EXPIRED", "Your session has expired. Sign in again to continue.");
            return;
        }

        // Build authorities from role-based permission matrix
        // NEVER trust role information provided by frontend requests - always load from database
        MarketFlowPrincipal principal = new MarketFlowPrincipal(
                user.getId(), user.getFirebaseUid(), user.getEmail(), user.getDisplayName(), user.getRole(), sessionId);
        List<SimpleGrantedAuthority> authorities = new ArrayList<>();
        authorities.add(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()));
        // Add all permissions from the role-based matrix
        for (Permission permission : RolePermissions.forRole(user.getRole())) {
            authorities.add(new SimpleGrantedAuthority("PERM_" + permission.name()));
        }
        // Also add any additional permissions from the user entity if needed
        // (This ensures database is the source of truth for permissions)

        var authentication = new UsernamePasswordAuthenticationToken(
                principal,
                null,
                authorities);
        SecurityContextHolder.getContext().setAuthentication(authentication);
        chain.doFilter(request, response);
    }

    private void writeError(HttpServletResponse response, int status, String code, String message) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write("{\"code\":\"" + code + "\",\"message\":\"" + escape(message) + "\"}");
    }

    private String escape(String value) {
        return value.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", " ").replace("\r", " ");
    }
}
