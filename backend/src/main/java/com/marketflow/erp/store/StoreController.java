package com.marketflow.erp.store;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;


@RestController
@RequestMapping("/api/v1/stores")
public class StoreController {
    private final JdbcTemplate jdbc;

    public StoreController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Returns the configured single store; shop_settings is intentionally the only store source. */
    @GetMapping
    @PreAuthorize("hasAuthority('PERM_DASHBOARD_VIEW')")
    public StoreResponse currentStore() {
        return jdbc.query(
                "SELECT id, store_name, legal_name, phone, email, address_line1, address_line2, city, district, " +
                        "state, state_code, postal_code, currency_code, time_zone FROM public.shop_settings WHERE id = 1",
                rs -> {
                    if (!rs.next()) {
                        throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Store settings have not been configured yet.");
                    }
                    return new StoreResponse(
                            rs.getInt("id"), rs.getString("store_name"), rs.getString("legal_name"),
                            rs.getString("phone"), rs.getString("email"), rs.getString("address_line1"),
                            rs.getString("address_line2"), rs.getString("city"), rs.getString("district"),
                            rs.getString("state"), rs.getString("state_code"), rs.getString("postal_code"), rs.getString("currency_code"),
                            rs.getString("time_zone"));
                });
    }

    public record StoreResponse(int id, String storeName, String legalName, String phone, String email,
                                String addressLine1, String addressLine2, String city, String district,
                                String state, String stateCode, String postalCode, String currencyCode, String timeZone) { }
}
