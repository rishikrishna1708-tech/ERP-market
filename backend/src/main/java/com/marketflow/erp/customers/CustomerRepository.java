package com.marketflow.erp.customers;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CustomerRepository extends JpaRepository<CustomerEntity, UUID> {
    Optional<CustomerEntity> findByEmailIgnoreCase(String email);
    Optional<CustomerEntity> findByPhone(String phone);
    List<CustomerEntity> findAllByActiveTrueOrderByCreatedAtDesc();
    boolean existsByEmailIgnoreCase(String email);
    boolean existsByPhone(String phone);
}
