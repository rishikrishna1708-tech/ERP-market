package com.marketflow.erp.customers;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public final class CustomerDtos {
    private CustomerDtos() {}

    public record CustomerResponse(
            UUID id,
            String fullName,
            String phone,
            String email,
            boolean loyaltyEnabled,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record CreateCustomerRequest(
            @NotBlank @Size(max = 180) String fullName,
            @Size(max = 20) String phone,
            @Email @Size(max = 320) String email
    ) {}

    public record UpdateCustomerRequest(
            @Size(max = 180) String fullName,
            @Size(max = 20) String phone,
            @Email @Size(max = 320) String email
    ) {}
}