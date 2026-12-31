package com.marketflow.erp.staff;

import com.google.firebase.auth.AuthErrorCode;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.UserRecord;
import com.marketflow.erp.audit.AuditLogService;
import com.marketflow.erp.security.MarketFlowPrincipal;
import com.marketflow.erp.staff.StaffDtos.CreateStaffRequest;
import com.marketflow.erp.staff.StaffDtos.CreateStaffResult;
import com.marketflow.erp.staff.StaffDtos.StaffInviteResponse;
import com.marketflow.erp.staff.StaffDtos.StaffMemberResponse;
import com.marketflow.erp.staff.StaffDtos.UpdateStaffRequest;
import com.marketflow.erp.users.AppRole;
import com.marketflow.erp.users.AppUserEntity;
import com.marketflow.erp.users.AppUserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Function;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import java.util.stream.Collectors;

@Service
public class StaffService {
    private static final Logger LOGGER = LoggerFactory.getLogger(StaffService.class);
    private static final Set<String> VALID_EMPLOYMENT_TYPES = Set.of("FULL_TIME", "PART_TIME", "TEMPORARY", "CONTRACT");
    private static final Set<String> VALID_EMPLOYMENT_STATUSES = Set.of("ACTIVE", "ON_LEAVE", "RESIGNED", "TERMINATED");
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final AppUserRepository users;
    private final StaffProfileRepository profiles;
    private final FirebaseAuth firebaseAuth;
    private final AuditLogService auditLog;
    private final JdbcTemplate jdbc;

    public StaffService(AppUserRepository users, StaffProfileRepository profiles,
                        FirebaseAuth firebaseAuth, AuditLogService auditLog, JdbcTemplate jdbc) {
        this.users = users;
        this.profiles = profiles;
        this.firebaseAuth = firebaseAuth;
        this.auditLog = auditLog;
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public List<StaffMemberResponse> list(String search, AppRole roleFilter, Boolean activeFilter) {
        List<AppUserEntity> allUsers = users.findAllByOrderByCreatedAtDesc();
        List<StaffProfileEntity> allProfiles = profiles.findAll();
        Map<UUID, StaffProfileEntity> profileMap = allProfiles.stream()
                .filter(p -> p.getAppUserId() != null)
                .collect(Collectors.toMap(StaffProfileEntity::getAppUserId, Function.identity(), (a, b) -> a));

        List<StaffMemberResponse> combined = new java.util.ArrayList<>();
        for (AppUserEntity user : allUsers) {
            combined.add(toResponse(user, profileMap.get(user.getId())));
        }
        for (StaffProfileEntity profile : allProfiles) {
            if (profile.getAppUserId() == null) {
                combined.add(toProfileOnlyResponse(profile));
            }
        }

        String q = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        return combined.stream()
                .filter(item -> roleFilter == null || item.role() == roleFilter)
                .filter(item -> activeFilter == null || item.active() == activeFilter)
                .filter(item -> q.isEmpty()
                        || item.fullName().toLowerCase(Locale.ROOT).contains(q)
                        || (item.email() != null && item.email().toLowerCase(Locale.ROOT).contains(q))
                        || (item.employeeCode() != null && item.employeeCode().toLowerCase(Locale.ROOT).contains(q))
                        || (item.designation() != null && item.designation().toLowerCase(Locale.ROOT).contains(q)))
                .toList();
    }

    @Transactional(readOnly = true)
    public StaffMemberResponse get(UUID userId) {
        AppUserEntity user = findUser(userId);
        StaffProfileEntity profile = profiles.findByAppUserId(user.getId()).orElse(null);
        return toResponse(user, profile);
    }

    @Transactional
    public StaffMemberResponse updateSalary(UUID profileId, BigDecimal baseSalary, MarketFlowPrincipal actor) {
        StaffProfileEntity profile = profiles.findById(profileId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Staff profile was not found."));
        if (baseSalary == null || baseSalary.signum() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Base salary cannot be negative.");
        }
        BigDecimal previous = profile.getBaseSalary();
        profile.setBaseSalary(baseSalary);
        StaffProfileEntity saved = profiles.saveAndFlush(profile);
        auditLog.record(actor.userId(), "STAFF_BASE_SALARY_UPDATED", "STAFF", saved.getId(),
                Map.of("baseSalary", previous), Map.of("baseSalary", baseSalary));
        return saved.getAppUserId() == null ? toProfileOnlyResponse(saved)
                : toResponse(findUser(saved.getAppUserId()), saved);
    }

    @Transactional
    public CreateStaffResult create(CreateStaffRequest request, MarketFlowPrincipal actor) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        String employeeCode = request.employeeCode() == null || request.employeeCode().isBlank()
                ? generateEmployeeCode(request.role())
                : request.employeeCode().trim().toUpperCase(Locale.ROOT);
        String fullName = request.fullName().trim();

        if (request.role() == AppRole.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Admin accounts cannot be created through employee provisioning.");
        }
        if (users.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An employee account with this email already exists.");
        }
        if (profiles.existsByEmployeeCodeIgnoreCase(employeeCode)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An employee with this Employee ID already exists.");
        }

        String employmentType = normalizeEmploymentType(request.employmentType());
        BigDecimal baseSalary = request.baseSalary() == null ? BigDecimal.ZERO : request.baseSalary();
        FirebaseProvisionResult fbResult = provisionFirebaseUser(email, fullName);
        AtomicBoolean firebaseCleanupClaimed = new AtomicBoolean(false);
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCompletion(int status) {
                    if (status != STATUS_COMMITTED
                            && firebaseCleanupClaimed.compareAndSet(false, true)) {
                        try {
                            firebaseAuth.deleteUser(fbResult.uid());
                        } catch (FirebaseAuthException cleanupFailure) {
                            LOGGER.warn("Firebase provisioning cleanup was not completed for UID {}; reconciliation is required.",
                                    fbResult.uid(), cleanupFailure);
                        }
                    }
                }
            });
        }

        try {
            AppUserEntity user = new AppUserEntity();
            user.setFirebaseUid(fbResult.uid());
            user.setEmail(email);
            user.setDisplayName(fullName);
            user.setRole(request.role());
            user.setActive(true);
            AppUserEntity savedUser = users.saveAndFlush(user);

            StaffProfileEntity profile = new StaffProfileEntity();
            profile.setAppUserId(savedUser.getId());
            profile.setEmployeeCode(employeeCode);
            profile.setFullName(fullName);
            profile.setEmail(email);
            profile.setPhone(trimOrNull(request.phone()));
            profile.setDesignation(trimOrNull(request.designation()));
            profile.setEmploymentType(employmentType);
            profile.setEmploymentStatus("ACTIVE");
            profile.setJoiningDate(request.joiningDate());
            profile.setBaseSalary(baseSalary);
            profile.setNotes(trimOrNull(request.notes()));
            profile.setCreatedBy(actor.userId());
            StaffProfileEntity savedProfile = profiles.saveAndFlush(profile);

            // Each employee receives an account-specific setup/reset link and sets their own password.
            String inviteLink = generateResetLinkOrThrow(email);

            Map<String, Object> details = new LinkedHashMap<>();
            details.put("employeeCode", employeeCode);
            details.put("email", email);
            details.put("fullName", fullName);
            details.put("role", request.role().name());
            details.put("designation", trimOrNull(request.designation()));
            auditLog.record(actor.userId(), "STAFF_CREATED", "STAFF", savedUser.getId(), null, details);

            return new CreateStaffResult(
                    toResponse(savedUser, savedProfile),
                    inviteLink,
                    fbResult.temporaryPassword(),
                    fbResult.statusMessage()
            );
        } catch (RuntimeException failure) {
            if (firebaseCleanupClaimed.compareAndSet(false, true)) {
                try {
                    firebaseAuth.deleteUser(fbResult.uid());
                } catch (FirebaseAuthException cleanupFailure) {
                    LOGGER.warn("Firebase provisioning cleanup was not completed for UID {}; reconciliation is required.",
                            fbResult.uid(), cleanupFailure);
                }
            }
            throw failure;
        }
    }

    @Transactional
    public StaffMemberResponse update(UUID userId, UpdateStaffRequest request, MarketFlowPrincipal actor) {
        AppUserEntity user = findUser(userId);
        StaffProfileEntity profile = profiles.findByAppUserId(userId).orElseGet(() -> {
            StaffProfileEntity created = new StaffProfileEntity();
            created.setAppUserId(userId);
            created.setCreatedBy(actor.userId());
            return created;
        });

        String employeeCode = request.employeeCode().trim().toUpperCase(Locale.ROOT);
        profiles.findByEmployeeCodeIgnoreCase(employeeCode).ifPresent(existing -> {
            if (profile.getId() == null || !existing.getId().equals(profile.getId())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Another employee already uses this Employee ID.");
            }
        });

        String fullName = request.fullName().trim();
        String employmentType = normalizeEmploymentType(request.employmentType());
        String employmentStatus = normalizeEmploymentStatus(request.employmentStatus());
        if (request.relievingDate() != null && request.joiningDate() != null
                && request.relievingDate().isBefore(request.joiningDate())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Relieving date cannot be before joining date.");
        }

        Map<String, Object> oldValues = new LinkedHashMap<>();
        oldValues.put("fullName", user.getDisplayName());
        oldValues.put("employeeCode", profile.getEmployeeCode());
        oldValues.put("designation", profile.getDesignation());
        oldValues.put("phone", profile.getPhone());
        oldValues.put("employmentStatus", profile.getEmploymentStatus());

        user.setDisplayName(fullName);
        AppUserEntity savedUser = users.saveAndFlush(user);

        profile.setEmployeeCode(employeeCode);
        profile.setFullName(fullName);
        profile.setEmail(user.getEmail());
        profile.setPhone(trimOrNull(request.phone()));
        profile.setDesignation(trimOrNull(request.designation()));
        profile.setEmploymentType(employmentType);
        profile.setEmploymentStatus(employmentStatus);
        profile.setJoiningDate(request.joiningDate());
        profile.setRelievingDate(request.relievingDate());
        profile.setBaseSalary(request.baseSalary() == null ? BigDecimal.ZERO : request.baseSalary());
        profile.setNotes(trimOrNull(request.notes()));
        StaffProfileEntity savedProfile = profiles.saveAndFlush(profile);

        if ("RESIGNED".equals(employmentStatus) || "TERMINATED".equals(employmentStatus)) {
            if (userId.equals(actor.userId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "You cannot deactivate your own account.");
            }
            user.setActive(false);
            savedUser = users.saveAndFlush(user);
            syncFirebaseDisabledState(user.getFirebaseUid(), true);
            auditLog.record(actor.userId(), "STAFF_ACCOUNT_DISABLED_BY_PROFILE",
                    "STAFF", savedUser.getId(),
                    Map.of("employmentStatus", oldValues.get("employmentStatus"), "active", true),
                    Map.of("employmentStatus", employmentStatus, "active", false));
        }

        syncFirebaseDisplayName(user.getFirebaseUid(), fullName);

        Map<String, Object> newValues = new LinkedHashMap<>();
        newValues.put("fullName", fullName);
        newValues.put("employeeCode", employeeCode);
        newValues.put("designation", profile.getDesignation());
        newValues.put("phone", profile.getPhone());
        newValues.put("employmentStatus", employmentStatus);
        auditLog.record(actor.userId(), "STAFF_UPDATED", "STAFF", savedUser.getId(), oldValues, newValues);

        return toResponse(savedUser, savedProfile);
    }

    @Transactional
    public StaffMemberResponse changeRole(UUID userId, AppRole newRole, MarketFlowPrincipal actor) {
        if (newRole == AppRole.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Admin role assignment is disabled. Use the controlled bootstrap process for initial administration.");
        }
        if (userId.equals(actor.userId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot change your own role.");
        }
        AppUserEntity user = findUser(userId);
        AppRole oldRole = user.getRole();
        if (oldRole == newRole) {
            return toResponse(user, profiles.findByAppUserId(userId).orElse(null));
        }

        user.setRole(newRole);
        AppUserEntity saved = users.saveAndFlush(user);

        auditLog.record(
                actor.userId(),
                "STAFF_ROLE_CHANGED",
                "STAFF",
                saved.getId(),
                Map.of("role", oldRole.name(), "email", saved.getEmail()),
                Map.of("role", newRole.name(), "email", saved.getEmail())
        );

        return toResponse(saved, profiles.findByAppUserId(userId).orElse(null));
    }

    @Transactional
    public StaffMemberResponse setActive(UUID userId, boolean active, MarketFlowPrincipal actor) {
        if (!active && userId.equals(actor.userId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot deactivate your own account.");
        }
        AppUserEntity user = findUser(userId);
        boolean previousActive = user.isActive();
        user.setActive(active);
        AppUserEntity saved = users.saveAndFlush(user);

        StaffProfileEntity profile = profiles.findByAppUserId(userId).orElse(null);
        if (profile != null) {
            if (active && ("TERMINATED".equals(profile.getEmploymentStatus()) || "RESIGNED".equals(profile.getEmploymentStatus()))) {
                profile.setEmploymentStatus("ACTIVE");
                profiles.saveAndFlush(profile);
            } else if (!active && "ACTIVE".equals(profile.getEmploymentStatus())) {
                profile.setEmploymentStatus("TERMINATED");
                profiles.saveAndFlush(profile);
            }
        }

        syncFirebaseDisabledState(user.getFirebaseUid(), !active);

        auditLog.record(
                actor.userId(),
                active ? "STAFF_ACTIVATED" : "STAFF_DEACTIVATED",
                "STAFF",
                saved.getId(),
                Map.of("active", previousActive, "email", saved.getEmail()),
                Map.of("active", active, "email", saved.getEmail())
        );

        return toResponse(saved, profile);
    }

    public StaffInviteResponse generateInviteOrReset(UUID userId, MarketFlowPrincipal actor) {
        AppUserEntity user = findUser(userId);
        String link = generateResetLinkOrThrow(user.getEmail());
        try {
            firebaseAuth.setCustomUserClaims(user.getFirebaseUid(), passwordChangeClaims());
            firebaseAuth.revokeRefreshTokens(user.getFirebaseUid());
        } catch (FirebaseAuthException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "Could not enforce password reset for this employee.");
        }

        auditLog.record(
                actor.userId(),
                "STAFF_INVITE_GENERATED",
                "STAFF",
                user.getId(),
                null,
                Map.of("email", user.getEmail(), "role", user.getRole().name())
        );

        return new StaffInviteResponse(
                user.getId(),
                user.getEmail(),
                link,
                "Secure Firebase password setup/reset link generated for " + user.getEmail() + "."
        );
    }

    private FirebaseProvisionResult provisionFirebaseUser(String email, String displayName) {
        try {
            firebaseAuth.getUserByEmail(email);
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This email already exists in Firebase. Use a new employee-specific email address; existing login identities are never shared or silently linked.");
        } catch (FirebaseAuthException ex) {
            if (ex.getAuthErrorCode() != AuthErrorCode.USER_NOT_FOUND) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                        "Firebase account lookup failed. Check the Firebase Admin SDK connection.");
            }
        }

        String generatedPassword = generateSecureTempPassword();
        try {
            UserRecord created = firebaseAuth.createUser(new UserRecord.CreateRequest()
                    .setEmail(email)
                    .setDisplayName(displayName)
                    .setPassword(generatedPassword)
                    .setEmailVerified(false)
                    .setDisabled(false));
            try {
                firebaseAuth.setCustomUserClaims(created.getUid(), passwordChangeClaims());
                return new FirebaseProvisionResult(
                        created.getUid(),
                        generatedPassword,
                        "Created a new, separate Firebase Authentication account.");
            } catch (FirebaseAuthException claimFailure) {
                try {
                    firebaseAuth.deleteUser(created.getUid());
                } catch (FirebaseAuthException ignored) {
                    LOGGER.error("Could not remove Firebase user after custom-claim setup failed.");
                }
                throw claimFailure;
            }
        } catch (FirebaseAuthException ex) {
            if (ex.getAuthErrorCode() == AuthErrorCode.EMAIL_ALREADY_EXISTS) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "This email already belongs to a Firebase account. Use a different employee email.");
            }
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "Could not create the employee's Firebase account. Check Firebase Authentication settings.");
        }
    }

    private void syncFirebaseDisplayName(String firebaseUid, String displayName) {
        try {
            firebaseAuth.updateUser(new UserRecord.UpdateRequest(firebaseUid).setDisplayName(displayName));
        } catch (FirebaseAuthException ignored) {
            // Non-fatal if Firebase user is temporarily unreachable during profile edit
        }
    }

    private void syncFirebaseDisabledState(String firebaseUid, boolean disabled) {
        try {
            firebaseAuth.updateUser(new UserRecord.UpdateRequest(firebaseUid).setDisabled(disabled));
            if (disabled) {
                firebaseAuth.revokeRefreshTokens(firebaseUid);
            }
        } catch (FirebaseAuthException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Could not update Firebase account status: " + ex.getMessage());
        }
    }

    private String generateResetLinkOrThrow(String email) {
        try {
            return firebaseAuth.generatePasswordResetLink(email);
        } catch (FirebaseAuthException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Could not generate Firebase reset link: " + ex.getMessage());
        }
    }

    private AppUserEntity findUser(UUID userId) {
        return users.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Employee account was not found."));
    }

    private StaffMemberResponse toResponse(AppUserEntity user, StaffProfileEntity profile) {
        return new StaffMemberResponse(
                user.getId(),
                profile == null ? null : profile.getId(),
                user.getFirebaseUid(),
                profile == null ? null : profile.getEmployeeCode(),
                profile != null ? profile.getFullName() : user.getDisplayName(),
                user.getEmail(),
                profile == null ? null : profile.getPhone(),
                profile == null ? null : profile.getDesignation(),
                user.getRole(),
                user.isActive(),
                true,
                profile == null ? "FULL_TIME" : profile.getEmploymentType(),
                profile == null ? (user.isActive() ? "ACTIVE" : "TERMINATED") : profile.getEmploymentStatus(),
                profile == null ? null : profile.getJoiningDate(),
                profile == null ? null : profile.getRelievingDate(),
                profile == null ? BigDecimal.ZERO : profile.getBaseSalary(),
                profile == null ? null : profile.getNotes(),
                user.getLastLoginAt(),
                user.getCreatedAt(),
                user.getUpdatedAt()
        );
    }

    private StaffMemberResponse toProfileOnlyResponse(StaffProfileEntity profile) {
        boolean isActive = "ACTIVE".equalsIgnoreCase(profile.getEmploymentStatus());
        return new StaffMemberResponse(
                null,
                profile.getId(),
                null,
                profile.getEmployeeCode(),
                profile.getFullName(),
                profile.getEmail(),
                profile.getPhone(),
                profile.getDesignation(),
                null,
                isActive,
                false,
                profile.getEmploymentType(),
                profile.getEmploymentStatus(),
                profile.getJoiningDate(),
                profile.getRelievingDate(),
                profile.getBaseSalary(),
                profile.getNotes(),
                null,
                profile.getCreatedAt(),
                profile.getUpdatedAt()
        );
    }

    private static String normalizeEmploymentType(String type) {
        if (type == null || type.isBlank()) return "FULL_TIME";
        String upper = type.trim().toUpperCase(Locale.ROOT);
        if (!VALID_EMPLOYMENT_TYPES.contains(upper)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid employment type.");
        }
        return upper;
    }

    private static String normalizeEmploymentStatus(String status) {
        if (status == null || status.isBlank()) return "ACTIVE";
        String upper = status.trim().toUpperCase(Locale.ROOT);
        if (!VALID_EMPLOYMENT_STATUSES.contains(upper)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid employment status.");
        }
        return upper;
    }

    private static String trimOrNull(String val) {
        if (val == null || val.isBlank()) return null;
        return val.trim();
    }

    private String generateEmployeeCode(AppRole role) {
        String prefix = switch (role) {
            case MANAGER -> "MGR";
            case CASHIER -> "CSR";
            case INVENTORY_STAFF -> "STF";
            case ACCOUNTS -> "ACC";
            case ADMIN -> throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Admin accounts cannot be created through employee provisioning.");
        };

        jdbc.queryForObject(
                "SELECT pg_advisory_xact_lock(hashtext(?))",
                Object.class,
                "marketflow:employee-code:" + prefix);
        Integer highest = jdbc.queryForObject("""
                SELECT COALESCE(MAX(CAST(SUBSTRING(employee_code FROM '[0-9]+$') AS INTEGER)), 0)
                FROM public.staff_profiles
                WHERE employee_code LIKE ?
                """, Integer.class, prefix + "-%");
        int next = highest == null ? 1 : highest + 1;
        return prefix + "-" + String.format(Locale.ROOT, "%03d", next);
    }

    private static String generateSecureTempPassword() {
        byte[] bytes = new byte[18];
        SECURE_RANDOM.nextBytes(bytes);
        return "Mf!" + Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static Map<String, Object> passwordChangeClaims() {
        return Map.of(
                "passwordChangeRequired", true,
                "passwordChangeRequiredSince", Instant.now().minusSeconds(1).getEpochSecond());
    }

    private record FirebaseProvisionResult(String uid, String temporaryPassword, String statusMessage) { }
}
