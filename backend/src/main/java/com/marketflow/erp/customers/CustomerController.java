package com.marketflow.erp.customers;

import com.marketflow.erp.security.MarketFlowPrincipal;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

import static com.marketflow.erp.customers.CustomerDtos.*;

@RestController
@RequestMapping("/api/v1/customers")
public class CustomerController {
    private final CustomerService customerService;

    public CustomerController(CustomerService customerService) {
        this.customerService = customerService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_CUSTOMER_VIEW')")
    public List<CustomerResponse> listCustomers(
            @RequestParam(required = false) String search) {
        return customerService.listCustomers(search);
    }

    @GetMapping("/{customerId}")
    @PreAuthorize("hasAuthority('PERM_CUSTOMER_VIEW')")
    public CustomerResponse getCustomer(@PathVariable UUID customerId) {
        return customerService.getCustomer(customerId);
    }

    @PostMapping
    @PreAuthorize("hasAuthority('PERM_CUSTOMER_MANAGE')")
    public CustomerResponse createCustomer(@Valid @RequestBody CreateCustomerRequest request,
                                           @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return customerService.createCustomer(request, actor);
    }

    @PutMapping("/{customerId}")
    @PreAuthorize("hasAuthority('PERM_CUSTOMER_MANAGE')")
    public CustomerResponse updateCustomer(@PathVariable UUID customerId,
                                           @Valid @RequestBody UpdateCustomerRequest request,
                                           @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return customerService.updateCustomer(customerId, request, actor);
    }

    @DeleteMapping("/{customerId}")
    @PreAuthorize("hasAuthority('PERM_CUSTOMER_MANAGE')")
    public void deleteCustomer(@PathVariable UUID customerId,
                               @AuthenticationPrincipal MarketFlowPrincipal actor) {
        customerService.deleteCustomer(customerId, actor);
    }

    @GetMapping("/by-email/{email}")
    @PreAuthorize("hasAuthority('PERM_CUSTOMER_VIEW')")
    public CustomerResponse findByEmail(@PathVariable String email) {
        return customerService.findByEmail(email);
    }

    @GetMapping("/by-phone/{phone}")
    @PreAuthorize("hasAuthority('PERM_CUSTOMER_VIEW')")
    public CustomerResponse findByPhone(@PathVariable String phone) {
        return customerService.findByPhone(phone);
    }
}