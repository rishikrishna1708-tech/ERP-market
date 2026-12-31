package com.marketflow.erp.operations;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.time.LocalDate;
import java.util.Map;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import com.marketflow.erp.security.MarketFlowPrincipal;
import com.marketflow.erp.users.AppRole;

import java.util.UUID;

class RetailOperationsServiceTest {
    @Test
    void extractsGstFromTheTaxInclusiveSellingPrice() {
        var local = RetailOperationsService.inclusiveTax(
                new java.math.BigDecimal("105.00"),
                new java.math.BigDecimal("2.50"),
                new java.math.BigDecimal("2.50"),
                java.math.BigDecimal.ZERO,
                true);

        assertEquals(new java.math.BigDecimal("100.00"), local.taxable());
        assertEquals(new java.math.BigDecimal("2.50"), local.cgst());
        assertEquals(new java.math.BigDecimal("2.50"), local.sgst());
        assertEquals(new java.math.BigDecimal("0.00"), local.igst());
        assertEquals(new java.math.BigDecimal("105.00"), local.lineTotal());
    }

    @Test
    void allocatesInclusiveTaxRoundingWithoutChangingTheGrossLineAmount() {
        var local = RetailOperationsService.inclusiveTax(
                new java.math.BigDecimal("0.99"),
                new java.math.BigDecimal("2.50"),
                new java.math.BigDecimal("2.50"),
                java.math.BigDecimal.ZERO,
                true);

        assertEquals(new java.math.BigDecimal("0.94"), local.taxable());
        assertEquals(new java.math.BigDecimal("0.05"), local.cgst().add(local.sgst()));
        assertEquals(new java.math.BigDecimal("0.99"), local.lineTotal());

        var interstate = RetailOperationsService.inclusiveTax(
                new java.math.BigDecimal("105.00"),
                java.math.BigDecimal.ZERO,
                java.math.BigDecimal.ZERO,
                new java.math.BigDecimal("5.00"),
                false);
        assertEquals(new java.math.BigDecimal("100.00"), interstate.taxable());
        assertEquals(new java.math.BigDecimal("5.00"), interstate.igst());
        assertEquals(new java.math.BigDecimal("105.00"), interstate.lineTotal());
    }

    @Test
    void roundsInvoiceTotalsToTheNearestRupeeAndKeepsTheDifferenceSeparate() {
        assertEquals(new java.math.BigDecimal("106.00"),
                RetailOperationsService.roundToRupee(new java.math.BigDecimal("105.50")));
        assertEquals(new java.math.BigDecimal("0.10"),
                RetailOperationsService.roundOff(new java.math.BigDecimal("104.90")));
        assertEquals(new java.math.BigDecimal("-0.40"),
                RetailOperationsService.roundOff(new java.math.BigDecimal("105.40")));
    }

    @Test
    void invoiceRoundOffNeverRaisesTotalAboveTheMrpCap() {
        assertEquals(new java.math.BigDecimal("10.50"),
                RetailOperationsService.roundWithinMrp(new java.math.BigDecimal("10.50"),
                        new java.math.BigDecimal("10.50")));
        assertEquals(new java.math.BigDecimal("11.00"),
                RetailOperationsService.roundWithinMrp(new java.math.BigDecimal("10.50"),
                        new java.math.BigDecimal("11.00")));
    }

    @Test
    void returnRoundOffNeverExceedsTheAllocatedOriginalLineAmount() {
        assertEquals(new java.math.BigDecimal("3.50"),
                RetailOperationsService.roundReturnWithinOriginalAmount(new java.math.BigDecimal("3.50")));
        assertEquals(new java.math.BigDecimal("3.00"),
                RetailOperationsService.roundReturnWithinOriginalAmount(new java.math.BigDecimal("3.49")));
    }

    @Test
    void salesAndReturnDateFiltersUseAnExplicitKolkataTimestampBoundary() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        RetailOperationsService service = new RetailOperationsService(jdbc, mock(JsonMapper.class));
        when(jdbc.queryForList(anyString(), any(Object[].class))).thenReturn(List.of());
        LocalDate from=LocalDate.parse("2026-12-30");
        LocalDate to=LocalDate.parse("2026-12-30");

        service.sales(null,from,to);
        service.salesReturns(null,from,to);

        ArgumentCaptor<String> sql=ArgumentCaptor.forClass(String.class);
        verify(jdbc,times(2)).queryForList(sql.capture(),any(Object[].class));
        for(String statement:sql.getAllValues()) {
            org.junit.jupiter.api.Assertions.assertTrue(statement.contains(
                    "(?::date)::timestamp AT TIME ZONE 'Asia/Kolkata'"));
            org.junit.jupiter.api.Assertions.assertTrue(statement.contains(
                    "((?::date + INTERVAL '1 day')::timestamp AT TIME ZONE 'Asia/Kolkata')"));
        }
    }

    @Test
    void rejectsAnyAuthorizedOrDefaultUnitPriceAboveMrp() {
        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> RetailOperationsService.enforceMrpCeiling(
                        new java.math.BigDecimal("105.01"), new java.math.BigDecimal("105.00")));
        assertEquals(new java.math.BigDecimal("105.00"),
                RetailOperationsService.enforceMrpCeiling(
                        new java.math.BigDecimal("105.00"), new java.math.BigDecimal("105.00")));
    }

    @Test
    void enforcesConfiguredUnitQuantityPrecision() {
        RetailOperationsService.validateQuantityPrecision(new java.math.BigDecimal("0.125"),true,3);
        RetailOperationsService.validateQuantityPrecision(new java.math.BigDecimal("2.00"),false,0);
        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> RetailOperationsService.validateQuantityPrecision(
                        new java.math.BigDecimal("0.125"),false,3));
        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> RetailOperationsService.validateQuantityPrecision(
                        new java.math.BigDecimal("0.0001"),true,3));
    }

    @Test
    void repeatedPartialReturnsAllocateTheFullOriginalLineAmountExactlyOnce() {
        var sold = new java.math.BigDecimal("10.00");
        var soldQuantity = new java.math.BigDecimal("3");
        var first = RetailOperationsService.proportionalAmount(sold, java.math.BigDecimal.ZERO,
                java.math.BigDecimal.ONE, soldQuantity);
        var second = RetailOperationsService.proportionalAmount(sold, java.math.BigDecimal.ONE,
                java.math.BigDecimal.ONE, soldQuantity);
        var finalPart = RetailOperationsService.proportionalAmount(sold, new java.math.BigDecimal("2"),
                java.math.BigDecimal.ONE, soldQuantity);

        assertEquals(new java.math.BigDecimal("3.33"), first);
        assertEquals(new java.math.BigDecimal("3.34"), second);
        assertEquals(new java.math.BigDecimal("3.33"), finalPart);
        assertEquals(sold, first.add(second).add(finalPart));
    }

    @Test
    void derivesBusinessDateInAsiaKolkataRatherThanUtc() {
        assertEquals(LocalDate.parse("2026-12-31"),
                RetailOperationsService.businessDate(Instant.parse("2026-12-30T20:00:00Z")));
    }

    @Test
    void checkoutUsesDatabaseSellingPriceUnlessAuthorizedOverrideIsSupplied() {
        var databasePrice = new java.math.BigDecimal("12.50");

        assertEquals(databasePrice, RetailOperationsService.resolveUnitPrice(Map.of(), databasePrice, false));
        assertEquals(databasePrice, RetailOperationsService.resolveUnitPrice(Map.of("unitPrice", "12.50"), databasePrice, false));
        assertEquals(new java.math.BigDecimal("11.00"),
                RetailOperationsService.resolveUnitPrice(Map.of("unitPrice", "11.00"), databasePrice, true));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> RetailOperationsService.resolveUnitPrice(Map.of("unitPrice", "11.00"), databasePrice, false));
        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        assertThrows(ResponseStatusException.class,
                () -> RetailOperationsService.resolveUnitPrice(Map.of("unitPrice", "-1.00"), databasePrice, true));
    }

    @Test
    void suppliersWithoutSearchBindNonNullSearchParameters() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        RetailOperationsService service = new RetailOperationsService(jdbc, mock(JsonMapper.class));
        when(jdbc.queryForList(anyString(), any(Object[].class))).thenReturn(List.of());

        service.suppliers(null);

        ArgumentCaptor<Object[]> parameters = ArgumentCaptor.forClass(Object[].class);
        ArgumentCaptor<String> sql = ArgumentCaptor.forClass(String.class);
        verify(jdbc).queryForList(sql.capture(), parameters.capture());
        assertEquals("", parameters.getValue()[0]);
        assertArrayEquals(new Object[]{"", "", "", ""}, parameters.getValue());
        org.junit.jupiter.api.Assertions.assertTrue(sql.getValue().contains("COALESCE(s.phone,'')"));
    }

    @Test
    void purchaseOrdersWithoutStatusBindNonNullFilterParameters() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        RetailOperationsService service = new RetailOperationsService(jdbc, mock(JsonMapper.class));
        when(jdbc.queryForList(anyString(), any(Object[].class))).thenReturn(List.of());

        service.purchaseOrders(null);

        ArgumentCaptor<Object[]> parameters = ArgumentCaptor.forClass(Object[].class);
        ArgumentCaptor<String> sql = ArgumentCaptor.forClass(String.class);
        verify(jdbc).queryForList(sql.capture(), parameters.capture());
        assertArrayEquals(new Object[]{"", ""}, parameters.getValue());
        org.junit.jupiter.api.Assertions.assertTrue(sql.getValue().contains("WHERE (? = '' OR po.status=?)"));
    }

    @Test
    void salesWithoutSearchBindsNonNullSearchAndDateParameters() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        RetailOperationsService service = new RetailOperationsService(jdbc, mock(JsonMapper.class));
        when(jdbc.queryForList(anyString(), any(Object[].class))).thenReturn(List.of());

        service.sales(null, LocalDate.parse("2026-01-01"), LocalDate.parse("2026-01-31"));

        ArgumentCaptor<Object[]> parameters = ArgumentCaptor.forClass(Object[].class);
        verify(jdbc).queryForList(anyString(), parameters.capture());
        assertArrayEquals(new Object[]{"", "", "", LocalDate.parse("2026-01-01"), LocalDate.parse("2026-01-01"),
                LocalDate.parse("2026-01-31"), LocalDate.parse("2026-01-31")}, parameters.getValue());
    }

    @Test
    void salesOnlyQueriesCompletedRecordsAndRejectsAnInvertedDateRange() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        RetailOperationsService service = new RetailOperationsService(jdbc, mock(JsonMapper.class));
        when(jdbc.queryForList(anyString(), any(Object[].class))).thenReturn(List.of());

        service.sales(null, null, null);
        ArgumentCaptor<String> sql = ArgumentCaptor.forClass(String.class);
        verify(jdbc).queryForList(sql.capture(), any(Object[].class));
        org.junit.jupiter.api.Assertions.assertTrue(sql.getValue().contains("s.status='COMPLETED'"));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.sales(null, LocalDate.parse("2026-02-01"), LocalDate.parse("2026-01-01")));
        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
    }

    @Test
    void storeSetupRejectsMissingRequiredBusinessDetailsBeforeDatabaseAccess() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        RetailOperationsService service = new RetailOperationsService(jdbc, mock(JsonMapper.class));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.initializeShopSettings(Map.of(), null));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(jdbc);
    }

    @Test
    void repeatedStoreSetupDoesNotOverwriteTheConfiguredSingleton() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        RetailOperationsService service = new RetailOperationsService(jdbc, mock(JsonMapper.class));
        when(jdbc.update(anyString(), any(Object[].class))).thenReturn(0);
        Map<String,Object> details = Map.of(
                "storeName", "Verified store",
                "phone", "9876543210",
                "email", "store@example.com",
                "addressLine1", "1 Market Road",
                "city", "Chennai",
                "state", "Tamil Nadu",
                "stateCode", "33",
                "postalCode", "600001");
        MarketFlowPrincipal actor = new MarketFlowPrincipal(UUID.randomUUID(), "test", "test@example.com", "Test Admin", AppRole.ADMIN, null);

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.initializeShopSettings(details, actor));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verify(jdbc).update(contains("ON CONFLICT (id) DO NOTHING"), any(Object[].class));
    }
}
