package com.marketflow.erp.staff;

import com.google.firebase.ErrorCode;
import com.google.firebase.auth.AuthErrorCode;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.UserRecord;
import com.google.firebase.IncomingHttpResponse;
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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.junit.jupiter.SpringExtension;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.Instant;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(SpringExtension.class)
class StaffServiceTest {

    @Mock
    private AppUserRepository users;

    @Mock
    private StaffProfileRepository profiles;

    @Mock
    private FirebaseAuth firebaseAuth;

    @Mock
    private AuditLogService auditLog;

    @Mock
    private JdbcTemplate jdbc;

    @InjectMocks
    private StaffService staffService;

    private MarketFlowPrincipal adminPrincipal;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        adminPrincipal = new MarketFlowPrincipal(
                UUID.randomUUID(), "admin-fuid", "admin@test.com", "Admin User", AppRole.ADMIN, UUID.randomUUID());
    }

    @Test
    void list_ShouldReturnAllStaffMembers() {
        AppUserEntity user1 = createUserEntity("user1@test.com", AppRole.CASHIER);
        AppUserEntity user2 = createUserEntity("user2@test.com", AppRole.MANAGER);
        org.springframework.test.util.ReflectionTestUtils.setField(user1, "id", UUID.randomUUID());
        org.springframework.test.util.ReflectionTestUtils.setField(user2, "id", UUID.randomUUID());
        List<AppUserEntity> usersList = Arrays.asList(user1, user2);
        StaffProfileEntity profile1 = createProfileEntity("EMP001", "User One", "user1@test.com");
        profile1.setAppUserId(user1.getId());
        StaffProfileEntity profile2 = createProfileEntity("EMP002", "User Two", "user2@test.com");
        profile2.setAppUserId(user2.getId());
        List<StaffProfileEntity> profilesList = Arrays.asList(profile1, profile2);

        when(users.findAllByOrderByCreatedAtDesc()).thenReturn(usersList);
        when(profiles.findAll()).thenReturn(profilesList);

        List<StaffMemberResponse> result = staffService.list(null, null, null);

        assertEquals(2, result.size());
        verify(users).findAllByOrderByCreatedAtDesc();
    }

    @Test
    void list_ShouldFilterByRole() {
        List<AppUserEntity> usersList = Arrays.asList(
                createUserEntity("cashier@test.com", AppRole.CASHIER),
                createUserEntity("manager@test.com", AppRole.MANAGER)
        );
        List<StaffProfileEntity> profilesList = Arrays.asList(
                createProfileEntity("EMP001", "Cashier User", "cashier@test.com"),
                createProfileEntity("EMP002", "Manager User", "manager@test.com")
        );

        when(users.findAllByOrderByCreatedAtDesc()).thenReturn(usersList);
        when(profiles.findAll()).thenReturn(profilesList);

        List<StaffMemberResponse> result = staffService.list(null, AppRole.CASHIER, null);

        assertEquals(1, result.size());
        assertEquals("cashier@test.com", result.get(0).email());
    }

    @Test
    void list_ShouldFilterByTextSearch() {
        UUID userId1 = UUID.randomUUID();
        UUID userId2 = UUID.randomUUID();

        AppUserEntity user1 = createUserEntity("john@test.com", AppRole.MANAGER);
        user1.setDisplayName("John Doe");

        AppUserEntity user2 = createUserEntity("jane@test.com", AppRole.CASHIER);
        user2.setDisplayName("Jane Doe");

        List<AppUserEntity> usersList = Arrays.asList(user1, user2);

        StaffProfileEntity profile1 = createProfileEntity("EMP001", "John Doe", "john@test.com");
        profile1.setAppUserId(userId1);

        StaffProfileEntity profile2 = createProfileEntity("EMP002", "Jane Doe", "jane@test.com");
        profile2.setAppUserId(userId2);

        List<StaffProfileEntity> profilesList = Arrays.asList(profile1, profile2);

        when(users.findAllByOrderByCreatedAtDesc()).thenReturn(usersList);
        when(profiles.findAll()).thenReturn(profilesList);

        List<StaffMemberResponse> result = staffService.list("john", null, null);

        assertEquals(1, result.size());
        assertEquals("John Doe", result.get(0).fullName());
    }

    @Test
    void create_ShouldSucceedWithNewFirebaseUser() throws FirebaseAuthException {
        String email = "newemployee@test.com";
        String fullName = "New Employee";
        String employeeCode = "EMP002";

        CreateStaffRequest request = new CreateStaffRequest(
                employeeCode, fullName, email, null, "Developer", AppRole.INVENTORY_STAFF,
                "FULL_TIME", LocalDate.now().minusYears(1), new BigDecimal("50000"), null
        );

        UserRecord mockUserRecord = mock(UserRecord.class);
        when(mockUserRecord.getUid()).thenReturn("new-fuid-123");

        AppUserEntity savedUser = new AppUserEntity();
        savedUser.setFirebaseUid("new-fuid-123");
        savedUser.setEmail(email);
        savedUser.setDisplayName(fullName);
        savedUser.setRole(AppRole.INVENTORY_STAFF);

        StaffProfileEntity savedProfile = new StaffProfileEntity();
        savedProfile.setEmployeeCode(employeeCode);
        savedProfile.setFullName(fullName);

        UserRecord updatedUserRecord = mock(UserRecord.class);
        when(updatedUserRecord.getUid()).thenReturn("new-fuid-123");

        when(users.existsByEmailIgnoreCase(email)).thenReturn(false);
        when(profiles.existsByEmployeeCodeIgnoreCase(employeeCode)).thenReturn(false);
        when(firebaseAuth.getUserByEmail(email)).thenThrow(createFirebaseAuthException(AuthErrorCode.USER_NOT_FOUND));
        when(firebaseAuth.createUser(any())).thenReturn(mockUserRecord);
        when(users.saveAndFlush(any())).thenReturn(savedUser);
        when(profiles.saveAndFlush(any())).thenReturn(savedProfile);
        when(firebaseAuth.generatePasswordResetLink(email)).thenReturn("https://reset.link");

        CreateStaffResult result = staffService.create(request, adminPrincipal);

        assertNotNull(result);
        assertEquals(employeeCode, result.member().employeeCode());
        assertEquals(email, result.member().email());
        assertEquals(AppRole.INVENTORY_STAFF, result.member().role());
        assertNotNull(result.inviteLink());
    }

    @Test
    void create_ShouldGenerateRoleIdAndRequireFirstPasswordChange() throws FirebaseAuthException {
        CreateStaffRequest request = new CreateStaffRequest(
                null, "New Cashier", "cashier.unique@test.com", null, "Cashier", AppRole.CASHIER,
                "FULL_TIME", LocalDate.now(), BigDecimal.ZERO, null
        );

        when(jdbc.queryForObject(contains("pg_advisory_xact_lock"), eq(Object.class), any(Object[].class)))
                .thenReturn(null);
        when(jdbc.queryForObject(contains("COALESCE(MAX"), eq(Integer.class), any(Object[].class)))
                .thenReturn(4);

        when(users.existsByEmailIgnoreCase("cashier.unique@test.com")).thenReturn(false);
        when(profiles.existsByEmployeeCodeIgnoreCase("CSR-005")).thenReturn(false);
        when(firebaseAuth.getUserByEmail("cashier.unique@test.com"))
                .thenThrow(createFirebaseAuthException(AuthErrorCode.USER_NOT_FOUND));

        UserRecord firebaseUser = mock(UserRecord.class);
        when(firebaseUser.getUid()).thenReturn("cashier-fuid");
        when(firebaseAuth.createUser(any())).thenReturn(firebaseUser);

        AppUserEntity savedUser = new AppUserEntity();
        savedUser.setFirebaseUid("cashier-fuid");
        savedUser.setEmail("cashier.unique@test.com");
        savedUser.setDisplayName("New Cashier");
        savedUser.setRole(AppRole.CASHIER);
        when(users.saveAndFlush(any())).thenReturn(savedUser);

        StaffProfileEntity savedProfile = new StaffProfileEntity();
        savedProfile.setEmployeeCode("CSR-005");
        savedProfile.setFullName("New Cashier");
        when(profiles.saveAndFlush(any())).thenReturn(savedProfile);
        when(firebaseAuth.generatePasswordResetLink("cashier.unique@test.com")).thenReturn("https://reset.link");

        CreateStaffResult result = staffService.create(request, adminPrincipal);

        assertEquals("CSR-005", result.member().employeeCode());
        assertNotNull(result.temporaryPassword());
        ArgumentCaptor<Map<String, Object>> claimsCaptor = ArgumentCaptor.forClass(Map.class);
        verify(firebaseAuth).setCustomUserClaims(eq("cashier-fuid"), claimsCaptor.capture());
        assertEquals(true, claimsCaptor.getValue().get("passwordChangeRequired"));
        assertTrue(claimsCaptor.getValue().containsKey("passwordChangeRequiredSince"));
        verify(auditLog).record(eq(adminPrincipal.userId()), eq("STAFF_CREATED"), eq("STAFF"),
                isNull(), isNull(), any(Map.class));
    }

    @Test
    void create_ShouldRejectAdminRoleThroughEmployeeProvisioning() {
        CreateStaffRequest request = new CreateStaffRequest(
                "EMP-ADMIN", "Extra Administrator", "other-admin@test.com", null, "Administrator", AppRole.ADMIN,
                "FULL_TIME", LocalDate.now(), BigDecimal.ZERO, null
        );

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> staffService.create(request, adminPrincipal));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verifyNoInteractions(firebaseAuth);
        verify(users, never()).saveAndFlush(any());
    }

    @Test
    void create_ShouldFailWhenEmailAlreadyExists() {
        CreateStaffRequest request = new CreateStaffRequest(
                "EMP002", "New Employee", "existing@test.com", null, "Developer", AppRole.CASHIER,
                "FULL_TIME", LocalDate.now().minusYears(1), new BigDecimal("50000"), null
        );

        when(users.existsByEmailIgnoreCase("existing@test.com")).thenReturn(true);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> staffService.create(request, adminPrincipal));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        assertTrue(ex.getReason().contains("already exists"));
    }

    @Test
    void create_ShouldFailWhenEmployeeCodeDuplicate() {
        CreateStaffRequest request = new CreateStaffRequest(
                "EMP001", "New Employee", "new@test.com", null, "Developer", AppRole.CASHIER,
                "FULL_TIME", LocalDate.now().minusYears(1), new BigDecimal("50000"), null
        );

        when(users.existsByEmailIgnoreCase("new@test.com")).thenReturn(false);
        when(profiles.existsByEmployeeCodeIgnoreCase("EMP001")).thenReturn(true);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> staffService.create(request, adminPrincipal));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        assertTrue(ex.getReason().contains("Employee ID already exists"));
    }

    @Test
    void create_ShouldRejectExistingUnlinkedFirebaseAccount() throws FirebaseAuthException {
        String email = "existingfirebase@test.com";
        String fullName = "Existing Firebase User";

        CreateStaffRequest request = new CreateStaffRequest(
                "EMP003", fullName, email, null, "Manager", AppRole.MANAGER,
                "FULL_TIME", LocalDate.now().minusYears(1), new BigDecimal("75000"), null
        );

        UserRecord existingUserRecord = mock(UserRecord.class);
        when(existingUserRecord.getUid()).thenReturn("existing-fuid-456");

        AppUserEntity savedUser = new AppUserEntity();
        savedUser.setFirebaseUid("existing-fuid-456");
        savedUser.setEmail(email);
        savedUser.setDisplayName(fullName);
        savedUser.setRole(AppRole.MANAGER);

        StaffProfileEntity savedProfile = new StaffProfileEntity();
        savedProfile.setEmployeeCode("EMP003");
        savedProfile.setFullName(fullName);

        UserRecord updatedUserRecord = mock(UserRecord.class);
        when(updatedUserRecord.getUid()).thenReturn("existing-fuid-456");

        when(users.existsByEmailIgnoreCase(email)).thenReturn(false);
        when(profiles.existsByEmployeeCodeIgnoreCase("EMP003")).thenReturn(false);
        when(firebaseAuth.getUserByEmail(email)).thenReturn(existingUserRecord);
        when(users.findByFirebaseUid("existing-fuid-456")).thenReturn(Optional.empty());
        when(firebaseAuth.updateUser(any())).thenReturn(updatedUserRecord);
        when(users.saveAndFlush(any())).thenReturn(savedUser);
        when(profiles.saveAndFlush(any())).thenReturn(savedProfile);
        when(firebaseAuth.generatePasswordResetLink(email)).thenReturn("https://reset.link");

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> staffService.create(request, adminPrincipal));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        assertTrue(ex.getReason().contains("existing login identities are never shared"));
        verify(firebaseAuth, never()).createUser(any());
    }

    @Test
    void create_ShouldFailWhenFirebaseAccountAlreadyLinked() throws FirebaseAuthException {
        String email = "alreadylinked@test.com";

        CreateStaffRequest request = new CreateStaffRequest(
                "EMP004", "Linked User", email, null, "Developer", AppRole.CASHIER,
                "FULL_TIME", LocalDate.now().minusYears(1), new BigDecimal("40000"), null
        );

        UserRecord existingUserRecord = mock(UserRecord.class);
        when(existingUserRecord.getUid()).thenReturn("other-fuid-789");

        AppUserEntity existingLinkedUser = new AppUserEntity();
        existingLinkedUser.setFirebaseUid("some-fuid-999");

        when(users.existsByEmailIgnoreCase(email)).thenReturn(false);
        when(profiles.existsByEmployeeCodeIgnoreCase("EMP004")).thenReturn(false);
        when(firebaseAuth.getUserByEmail(email)).thenReturn(existingUserRecord);
        when(users.findByFirebaseUid("other-fuid-789")).thenReturn(Optional.of(existingLinkedUser));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> staffService.create(request, adminPrincipal));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        assertTrue(ex.getReason().contains("existing login identities are never shared"));
    }

    @Test
    void update_ShouldSucceed() throws FirebaseAuthException {
        String employeeCode = "EMP005";
        String fullName = "Updated Employee";

        UpdateStaffRequest request = new UpdateStaffRequest(
                employeeCode, fullName, "555-1234", "Senior Developer", "FULL_TIME",
                "ACTIVE", LocalDate.now().minusYears(1), null,
                new BigDecimal("80000"), "Updated notes"
        );

        AppUserEntity existingUser = new AppUserEntity();
        existingUser.setEmail("updated@test.com");
        existingUser.setDisplayName("Old Name");
        existingUser.setFirebaseUid("test-fuid");

        StaffProfileEntity existingProfile = new StaffProfileEntity();
        existingProfile.setAppUserId(existingUser.getId());
        existingProfile.setEmployeeCode("OLD_CODE");
        existingProfile.setFullName("Old Name");

        UserRecord updatedUserRecord = mock(UserRecord.class);
        when(updatedUserRecord.getUid()).thenReturn(existingUser.getFirebaseUid());

        when(users.findById(any(UUID.class))).thenReturn(Optional.of(existingUser));
        when(profiles.findByAppUserId(any(UUID.class))).thenReturn(Optional.of(existingProfile));
        when(profiles.findByEmployeeCodeIgnoreCase(employeeCode)).thenReturn(Optional.empty());
        when(users.saveAndFlush(any())).thenReturn(existingUser);
        when(profiles.saveAndFlush(any())).thenReturn(existingProfile);
        when(firebaseAuth.updateUser(any())).thenReturn(updatedUserRecord);

        StaffMemberResponse result = staffService.update(UUID.randomUUID(), request, adminPrincipal);

        assertEquals(fullName, result.fullName());
        assertEquals(employeeCode, result.employeeCode());
        assertEquals("Senior Developer", result.designation());
    }

    @Test
    void update_ShouldDisableAccountWhenEmploymentStatusIsTerminated() throws FirebaseAuthException {
        UUID userId = UUID.randomUUID();
        UpdateStaffRequest request = new UpdateStaffRequest(
                "EMP-TERM", "Terminated Employee", "555-1234", "Cashier", "FULL_TIME",
                "TERMINATED", LocalDate.now().minusYears(1), LocalDate.now(),
                BigDecimal.ZERO, null
        );

        AppUserEntity existingUser = new AppUserEntity();
        existingUser.setEmail("terminated@test.com");
        existingUser.setDisplayName("Terminated Employee");
        existingUser.setFirebaseUid("terminated-fuid");
        existingUser.setActive(true);

        StaffProfileEntity existingProfile = new StaffProfileEntity();
        existingProfile.setAppUserId(userId);
        existingProfile.setEmployeeCode("EMP-TERM");
        existingProfile.setFullName("Terminated Employee");
        existingProfile.setEmploymentStatus("ACTIVE");

        when(users.findById(userId)).thenReturn(Optional.of(existingUser));
        when(profiles.findByAppUserId(userId)).thenReturn(Optional.of(existingProfile));
        when(profiles.findByEmployeeCodeIgnoreCase("EMP-TERM")).thenReturn(Optional.empty());
        when(users.saveAndFlush(any())).thenReturn(existingUser);
        when(profiles.saveAndFlush(any())).thenReturn(existingProfile);
        when(firebaseAuth.updateUser(any())).thenReturn(mock(UserRecord.class));

        StaffMemberResponse result = staffService.update(userId, request, adminPrincipal);

        assertFalse(result.active());
        assertEquals("TERMINATED", existingProfile.getEmploymentStatus());
        verify(firebaseAuth).revokeRefreshTokens("terminated-fuid");
    }

    @Test
    void update_ShouldFailWhenEmployeeCodeDuplicate() {
        UUID userId = UUID.randomUUID();

        UpdateStaffRequest request = new UpdateStaffRequest(
                "EMP001", "Updated", "555-1234", "Dev", "FULL_TIME",
                "ACTIVE", LocalDate.now().minusYears(1), null,
                new BigDecimal("80000"), null
        );

        AppUserEntity existingUser = new AppUserEntity();

        StaffProfileEntity existingProfile = new StaffProfileEntity();
        existingProfile.setAppUserId(userId);

        StaffProfileEntity duplicateProfile = new StaffProfileEntity();
        duplicateProfile.setEmployeeCode("EMP001");

        when(users.findById(userId)).thenReturn(Optional.of(existingUser));
        when(profiles.findByAppUserId(userId)).thenReturn(Optional.of(existingProfile));
        when(profiles.findByEmployeeCodeIgnoreCase("EMP001")).thenReturn(Optional.of(duplicateProfile));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> staffService.update(userId, request, adminPrincipal));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        assertTrue(ex.getReason().contains("Another employee"));
    }

    @Test
    void update_ShouldFailWhenRelievingDateBeforeJoiningDate() {
        UUID userId = UUID.randomUUID();

        UpdateStaffRequest request = new UpdateStaffRequest(
                "EMP006", "Test User", "555-1234", "Dev", "FULL_TIME",
                "ACTIVE", LocalDate.now().plusMonths(1), LocalDate.now().minusMonths(1),
                new BigDecimal("80000"), null
        );

        AppUserEntity existingUser = new AppUserEntity();

        when(users.findById(userId)).thenReturn(Optional.of(existingUser));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> staffService.update(userId, request, adminPrincipal));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertTrue(ex.getReason().contains("Relieving date cannot be before joining date"));
    }

    @Test
    void changeRole_ShouldSucceed() {
        UUID userId = UUID.randomUUID();

        AppUserEntity user = new AppUserEntity();
        user.setEmail("manager@test.com");
        user.setRole(AppRole.CASHIER);

        StaffProfileEntity profile = new StaffProfileEntity();
        profile.setAppUserId(userId);
        profile.setEmployeeCode("EMP010");
        profile.setFullName("Test User");

        when(users.findById(userId)).thenReturn(Optional.of(user));
        when(profiles.findByAppUserId(userId)).thenReturn(Optional.of(profile));
        when(users.saveAndFlush(any())).thenReturn(user);

        StaffMemberResponse result = staffService.changeRole(userId, AppRole.MANAGER, adminPrincipal);

        assertEquals(AppRole.MANAGER, result.role());
    }

    @Test
    void changeRole_ShouldPreventSelfRoleChange() {
        UUID userId = adminPrincipal.userId();

        AppUserEntity user = new AppUserEntity();
        user.setRole(AppRole.ADMIN);

        when(users.findById(userId)).thenReturn(Optional.of(user));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> staffService.changeRole(userId, AppRole.CASHIER, adminPrincipal));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertTrue(ex.getReason().contains("cannot change your own role"));
    }

    @Test
    void setActive_ShouldActivateUser() throws FirebaseAuthException {
        UUID userId = UUID.randomUUID();

        AppUserEntity user = new AppUserEntity();
        user.setEmail("inactive@test.com");
        user.setActive(false);
        user.setFirebaseUid("test-fuid-" + userId);

        StaffProfileEntity profile = new StaffProfileEntity();
        profile.setAppUserId(userId);
        profile.setEmploymentStatus("TERMINATED");

        UserRecord updatedUserRecord = mock(UserRecord.class);
        when(updatedUserRecord.getUid()).thenReturn(user.getFirebaseUid());

        when(users.findById(userId)).thenReturn(Optional.of(user));
        when(profiles.findByAppUserId(userId)).thenReturn(Optional.of(profile));
        when(users.saveAndFlush(any())).thenReturn(user);
        when(profiles.saveAndFlush(any())).thenReturn(profile);
        when(firebaseAuth.updateUser(any())).thenReturn(updatedUserRecord);
        doNothing().when(firebaseAuth).revokeRefreshTokens(any());

        StaffMemberResponse result = staffService.setActive(userId, true, adminPrincipal);

        assertTrue(result.active());
        assertEquals("ACTIVE", profile.getEmploymentStatus());
    }

    @Test
    void setActive_ShouldDeactivateUser() throws FirebaseAuthException {
        UUID userId = UUID.randomUUID();

        AppUserEntity user = new AppUserEntity();
        user.setEmail("active@test.com");
        user.setActive(true);
        user.setFirebaseUid("test-fuid-" + userId);

        StaffProfileEntity profile = new StaffProfileEntity();
        profile.setAppUserId(userId);
        profile.setEmploymentStatus("ACTIVE");

        UserRecord updatedUserRecord = mock(UserRecord.class);
        when(updatedUserRecord.getUid()).thenReturn(user.getFirebaseUid());

        when(users.findById(userId)).thenReturn(Optional.of(user));
        when(profiles.findByAppUserId(userId)).thenReturn(Optional.of(profile));
        when(users.saveAndFlush(any())).thenReturn(user);
        when(profiles.saveAndFlush(any())).thenReturn(profile);
        when(firebaseAuth.updateUser(any())).thenReturn(updatedUserRecord);

        StaffMemberResponse result = staffService.setActive(userId, false, adminPrincipal);

        assertFalse(result.active());
        assertEquals("TERMINATED", profile.getEmploymentStatus());
    }

    @Test
    void setActive_ShouldPreventSelfDeactivation() {
        UUID userId = adminPrincipal.userId();

        AppUserEntity user = new AppUserEntity();
        user.setActive(true);

        when(users.findById(userId)).thenReturn(Optional.of(user));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> staffService.setActive(userId, false, adminPrincipal));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertTrue(ex.getReason().contains("cannot deactivate your own account"));
    }

    @Test
    void generateInviteOrReset_ShouldGenerateResetLink() throws FirebaseAuthException {
        UUID userId = UUID.randomUUID();
        String email = "invitee@test.com";

        AppUserEntity user = new AppUserEntity();
        user.setEmail(email);
        user.setRole(AppRole.CASHIER);

        when(users.findById(userId)).thenReturn(Optional.of(user));
        when(firebaseAuth.generatePasswordResetLink(email)).thenReturn("https://invite.link/token");

        var result = staffService.generateInviteOrReset(userId, adminPrincipal);

        assertEquals(email, result.email());
        assertEquals("https://invite.link/token", result.resetLink());
        assertNotNull(result.message());
    }

    @Test
    void generateInviteOrReset_ShouldFailForNonexistentUser() {
        UUID userId = UUID.randomUUID();

        when(users.findById(userId)).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> staffService.generateInviteOrReset(userId, adminPrincipal));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void get_ShouldReturnStaffMemberResponse() {
        UUID userId = UUID.randomUUID();

        AppUserEntity user = new AppUserEntity();
        user.setFirebaseUid("test-fuid");
        user.setEmail("test@test.com");
        user.setDisplayName("Test User");
        user.setRole(AppRole.CASHIER);
        user.setActive(true);

        // Simulate that JPA generated the id when the user was persisted
        // In the get() method, user.getId() is used to look up the profile
        // We need to mock the findById to return the user, and then the profile lookup
        // will use user.getId() which will be null unless we handle this specially

        // The StaffService.get() method calls:
        // - findUser(userId) -> returns user
        // - profiles.findByAppUserId(user.getId()) -> this will fail because user.getId() is null

        // We need to configure the mock to return the user with a proper ID
        // or mock the internal behavior. The cleanest way is to ensure user has an ID
        // But since setId() doesn't exist, we need to use reflection or mock the save behavior
        // Let's check how other tests handle this...

        // Actually, looking at the service code more carefully:
        // get() calls findUser(userId) which calls users.findById(userId)
        // Then it calls profiles.findByAppUserId(user.getId())
        // So we need user.getId() to be non-null

        // We can use reflection to set the id field, or we need to ensure the test setup matches reality
        // In real usage, after save, the entity would have an ID

        // Let's use a spy with real method or reflection to set the ID
        try {
            java.lang.reflect.Field idField = AppUserEntity.class.getDeclaredField("id");
            idField.setAccessible(true);
            idField.set(user, userId);
        } catch (Exception e) {
            throw new RuntimeException(e);
        }

        StaffProfileEntity profile = new StaffProfileEntity();
        profile.setEmployeeCode("EMP007");
        profile.setFullName("Test User");
        profile.setAppUserId(userId);

        when(users.findById(userId)).thenReturn(Optional.of(user));
        when(profiles.findByAppUserId(userId)).thenReturn(Optional.of(profile));

        StaffMemberResponse result = staffService.get(userId);

        assertEquals("EMP007", result.employeeCode());
        assertEquals("Test User", result.fullName());
        assertEquals(AppRole.CASHIER, result.role());
    }

    @Test
    void list_ShouldFilterByActiveStatus() {
        UUID activeUserId = UUID.randomUUID();
        UUID inactiveUserId = UUID.randomUUID();

        AppUserEntity activeUser = createUserEntity("active@test.com", AppRole.CASHIER);
        activeUser.setActive(true);

        AppUserEntity inactiveUser = createUserEntity("inactive@test.com", AppRole.MANAGER);
        inactiveUser.setActive(false);

        List<AppUserEntity> usersList = Arrays.asList(activeUser, inactiveUser);

        StaffProfileEntity activeProfile = new StaffProfileEntity();
        activeProfile.setAppUserId(activeUserId);
        activeProfile.setEmployeeCode("EMP008");
        activeProfile.setFullName("Active User");

        StaffProfileEntity inactiveProfile = new StaffProfileEntity();
        inactiveProfile.setAppUserId(inactiveUserId);
        inactiveProfile.setEmployeeCode("EMP009");
        inactiveProfile.setFullName("Inactive User");

        List<StaffProfileEntity> profilesList = Arrays.asList(activeProfile, inactiveProfile);

        when(users.findAllByOrderByCreatedAtDesc()).thenReturn(usersList);
        when(profiles.findAll()).thenReturn(profilesList);

        List<StaffMemberResponse> result = staffService.list(null, null, true);

        assertEquals(1, result.size());
        assertTrue(result.get(0).active());
    }

    private FirebaseAuthException createFirebaseAuthException(AuthErrorCode code) throws FirebaseAuthException {
        return new FirebaseAuthException(
                ErrorCode.UNKNOWN,
                "Test exception",
                null,
                null,
                code
        );
    }

    private AppUserEntity createUserEntity(String email, AppRole role) {
        AppUserEntity user = new AppUserEntity();
        user.setFirebaseUid(UUID.randomUUID().toString());
        user.setEmail(email);
        user.setDisplayName(email.split("@")[0]);
        user.setRole(role);
        user.setActive(true);
        return user;
    }

    private StaffProfileEntity createProfileEntity(String employeeCode, String fullName, String email) {
        StaffProfileEntity profile = new StaffProfileEntity();
        profile.setEmployeeCode(employeeCode);
        profile.setFullName(fullName);
        profile.setEmail(email);
        return profile;
    }
}