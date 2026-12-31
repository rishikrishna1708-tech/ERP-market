package com.marketflow.erp.products;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ProductRequestValidationTest {
    private static jakarta.validation.ValidatorFactory validatorFactory;
    private static Validator validator;

    @BeforeAll
    static void setUpValidator() {
        validatorFactory = Validation.buildDefaultValidatorFactory();
        validator = validatorFactory.getValidator();
    }

    @AfterAll
    static void closeValidator() {
        validatorFactory.close();
    }

    @Test
    void sellingPriceIsRequiredAndCannotBeNegative() {
        assertViolation(request(null, null), "sellingPrice");
        assertViolation(request(new BigDecimal("-0.01"), null), "sellingPrice");
    }

    @Test
    void mrpCannotBeBelowSellingPrice() {
        assertViolation(request(new BigDecimal("10.00"), new BigDecimal("9.99")), "mrpAtLeastSellingPrice");
        assertValid(request(new BigDecimal("10.00"), new BigDecimal("10.00")));
        assertValid(request(new BigDecimal("10.00"), new BigDecimal("12.00")));
        assertValid(request(new BigDecimal("10.00"), null));
    }

    private static ProductRequest request(BigDecimal sellingPrice, BigDecimal mrp) {
        return new ProductRequest(
                "SKU-1", "Test product", null, UUID.randomUUID(), null, UUID.randomUUID(),
                null, null, BigDecimal.ZERO, sellingPrice, mrp, BigDecimal.ZERO, null,
                true, false, false, false, null, null, null, null, false);
    }

    private static void assertViolation(ProductRequest request, String property) {
        Set<String> properties = validator.validate(request).stream()
                .map(violation -> violation.getPropertyPath().toString())
                .collect(java.util.stream.Collectors.toSet());
        assertTrue(properties.contains(property), "Expected validation violation for " + property);
    }

    private static void assertValid(ProductRequest request) {
        assertFalse(validator.validate(request).iterator().hasNext());
    }
}
