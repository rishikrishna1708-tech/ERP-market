package com.marketflow.erp.staff;

import com.marketflow.erp.users.AppRole;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class StaffDtos {
    private StaffDtos() {
    }

    public record StaffMemberResponse(
            UUID userId,
            UUID profileId,
            String firebaseUid,
            String employeeCode,
            String fullName,
            String email,
            String phone,
            String designation,
            AppRole role,
            boolean active,
            boolean loginEnabled,
            String employmentType,
            String employmentStatus,
            LocalDate joiningDate,
            LocalDate relievingDate,
            BigDecimal baseSalary,
            String notes,
            Instant lastLoginAt,
            Instant createdAt,
            Instant updatedAt
    ) { }

    public record CreateStaffRequest(
            @Size(max = 40) String employeeCode,
            @NotBlank @Size(max = 150) String fullName,
            @NotBlank @Email @Size(max = 320) String email,
            @Size(max = 30) String phone,
            @Size(max = 100) String designation,
            @NotNull AppRole role,
            String employmentType,
            LocalDate joiningDate,
            @DecimalMin("0.00") BigDecimal baseSalary,
            String notes
    ) { }

    public record UpdateStaffRequest(
            @NotBlank @Size(max = 40) String employeeCode,
            @NotBlank @Size(max = 150) String fullName,
            @Size(max = 30) String phone,
            @Size(max = 100) String designation,
            String employmentType,
            String employmentStatus,
            LocalDate joiningDate,
            LocalDate relievingDate,
            @DecimalMin("0.00") BigDecimal baseSalary,
            String notes
    ) { }

    public record ChangeRoleRequest(@NotNull AppRole role) { }

    public record SalaryUpdateRequest(@NotNull @DecimalMin("0.00") BigDecimal baseSalary) { }

    public record CreateStaffResult(
            StaffMemberResponse member,
            String inviteLink,
            String temporaryPassword,
            String firebaseStatus
    ) { }

    public record StaffInviteResponse(
            UUID userId,
            String email,
            String resetLink,
            String message
    ) { }

    public record PermissionsMatrixResponse(
            List<PermissionDefinition> permissions,
            Map<String, List<String>> roleMatrix
    ) { }

    public record PermissionDefinition(String key, String description) { }
}
