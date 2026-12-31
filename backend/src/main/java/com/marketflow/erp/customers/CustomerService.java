package com.marketflow.erp.customers;

import com.marketflow.erp.audit.AuditLogService;
import com.marketflow.erp.customers.CustomerDtos.CreateCustomerRequest;
import com.marketflow.erp.customers.CustomerDtos.CustomerResponse;
import com.marketflow.erp.customers.CustomerDtos.UpdateCustomerRequest;
import com.marketflow.erp.security.MarketFlowPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class CustomerService {
    private final CustomerRepository customerRepository;
    private final AuditLogService auditLogService;

    public CustomerService(CustomerRepository customerRepository, AuditLogService auditLogService) {
        this.customerRepository = customerRepository;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public List<CustomerResponse> listCustomers(String search) {
        List<CustomerEntity> rows = customerRepository.findAllByActiveTrueOrderByCreatedAtDesc();
        if (search == null || search.isBlank()) return rows.stream().map(this::toCustomerResponse).toList();
        String term = search.toLowerCase().trim();
        return rows.stream().filter(customer ->
                contains(customer.getFullName(), term) || contains(customer.getPhone(), term)
                        || contains(customer.getEmail(), term) || contains(customer.getCustomerCode(), term))
                .map(this::toCustomerResponse).toList();
    }

    @Transactional(readOnly = true)
    public CustomerResponse getCustomer(UUID id) {
        return customerRepository.findById(id).filter(CustomerEntity::isActive)
                .map(this::toCustomerResponse)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found."));
    }

    @Transactional
    public CustomerResponse createCustomer(CreateCustomerRequest request, MarketFlowPrincipal actor) {
        if (request.email() != null && !request.email().isBlank()
                && customerRepository.existsByEmailIgnoreCase(request.email())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A customer with this email already exists.");
        }
        if (request.phone() != null && !request.phone().isBlank() && customerRepository.existsByPhone(request.phone())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A customer with this phone number already exists.");
        }

        CustomerEntity customer = new CustomerEntity();
        customer.setFullName(request.fullName().trim());
        customer.setPhone(blankToNull(request.phone()));
        customer.setEmail(blankToNull(request.email()));
        customer.setCreatedBy(actor.userId());
        customer.setLoyaltyEnabled(false);
        CustomerEntity saved = customerRepository.save(customer);
        auditLogService.record(actor.userId(), "CUSTOMER_CREATED", "CUSTOMER", saved.getId(), null, toMap(toCustomerResponse(saved)));
        return toCustomerResponse(saved);
    }

    @Transactional
    public CustomerResponse updateCustomer(UUID id, UpdateCustomerRequest request, MarketFlowPrincipal actor) {
        CustomerEntity customer = customerRepository.findById(id).filter(CustomerEntity::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found."));
        CustomerResponse old = toCustomerResponse(customer);

        if (request.fullName() != null) {
            if (request.fullName().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Customer name cannot be blank.");
            }
            customer.setFullName(request.fullName().trim());
        }
        if (request.phone() != null) {
            String phone = blankToNull(request.phone());
            if (phone != null && !phone.equals(customer.getPhone()) && customerRepository.existsByPhone(phone)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "A customer with this phone number already exists.");
            }
            customer.setPhone(phone);
        }
        if (request.email() != null) {
            String email = blankToNull(request.email());
            if (email != null && !email.equalsIgnoreCase(customer.getEmail()) && customerRepository.existsByEmailIgnoreCase(email)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "A customer with this email already exists.");
            }
            customer.setEmail(email);
        }
        CustomerEntity saved = customerRepository.save(customer);
        auditLogService.record(actor.userId(), "CUSTOMER_UPDATED", "CUSTOMER", saved.getId(),
                toMap(old), toMap(toCustomerResponse(saved)));
        return toCustomerResponse(saved);
    }

    @Transactional
    public void deleteCustomer(UUID id, MarketFlowPrincipal actor) {
        CustomerEntity customer = customerRepository.findById(id).filter(CustomerEntity::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found."));
        CustomerResponse old = toCustomerResponse(customer);
        customer.setActive(false);
        customerRepository.save(customer);
        auditLogService.record(actor.userId(), "CUSTOMER_DEACTIVATED", "CUSTOMER", id, toMap(old), null);
    }

    @Transactional(readOnly = true)
    public CustomerResponse findByEmail(String email) {
        return customerRepository.findByEmailIgnoreCase(email).filter(CustomerEntity::isActive)
                .map(this::toCustomerResponse).orElse(null);
    }

    @Transactional(readOnly = true)
    public CustomerResponse findByPhone(String phone) {
        return customerRepository.findByPhone(phone).filter(CustomerEntity::isActive)
                .map(this::toCustomerResponse).orElse(null);
    }

    private CustomerResponse toCustomerResponse(CustomerEntity entity) {
        return new CustomerResponse(entity.getId(), entity.getFullName(), entity.getPhone(), entity.getEmail(),
                entity.isLoyaltyEnabled(), entity.getCreatedAt(), entity.getUpdatedAt());
    }

    private Map<String, Object> toMap(CustomerResponse dto) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("fullName", dto.fullName());
        map.put("email", dto.email());
        map.put("phone", dto.phone());
        return map;
    }

    private boolean contains(String source, String term) {
        return source != null && source.toLowerCase().contains(term);
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
