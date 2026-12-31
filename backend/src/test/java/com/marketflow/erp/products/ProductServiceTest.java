package com.marketflow.erp.products;

import com.marketflow.erp.audit.AuditLogService;
import com.marketflow.erp.catalog.BrandRepository;
import com.marketflow.erp.catalog.CategoryEntity;
import com.marketflow.erp.catalog.CategoryRepository;
import com.marketflow.erp.catalog.TaxRateRepository;
import com.marketflow.erp.catalog.UnitEntity;
import com.marketflow.erp.catalog.UnitRepository;
import com.marketflow.erp.security.MarketFlowPrincipal;
import com.marketflow.erp.users.AppRole;
import com.marketflow.erp.users.AppUserEntity;
import com.marketflow.erp.users.AppUserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Field;
import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import org.mockito.ArgumentCaptor;

class ProductServiceTest {
    private final ProductRepository products = mock(ProductRepository.class);
    private final CategoryRepository categories = mock(CategoryRepository.class);
    private final BrandRepository brands = mock(BrandRepository.class);
    private final UnitRepository units = mock(UnitRepository.class);
    private final TaxRateRepository taxRates = mock(TaxRateRepository.class);
    private final ProductBarcodeRepository barcodes = mock(ProductBarcodeRepository.class);
    private final ProductPriceHistoryRepository priceHistory = mock(ProductPriceHistoryRepository.class);
    private final AppUserRepository users = mock(AppUserRepository.class);
    private final AuditLogService auditLog = mock(AuditLogService.class);
    private final ProductService service = new ProductService(
            products, categories, brands, units, taxRates, barcodes, priceHistory, users, auditLog);

    private UUID productId;
    private UUID categoryId;
    private UUID unitId;
    private UUID userId;
    private ProductEntity product;
    private CategoryEntity category;
    private UnitEntity unit;
    private AppUserEntity user;
    private MarketFlowPrincipal actor;
    private AtomicReference<ProductEntity> storedProduct;

    @BeforeEach
    void setUp() throws ReflectiveOperationException {
        productId = UUID.randomUUID();
        categoryId = UUID.randomUUID();
        unitId = UUID.randomUUID();
        userId = UUID.randomUUID();

        category = new CategoryEntity("Grocery", "grocery", null, null);
        setId(category, categoryId);
        unit = new UnitEntity("EA", "Each", "ea", false, (short) 0);
        setId(unit, unitId);
        user = new AppUserEntity();
        setId(user, userId);
        user.setDisplayName("Store Admin");

        product = new ProductEntity();
        setId(product, productId);
        product.setSku("RICE-001");
        product.setName("Rice");
        product.setCategory(category);
        product.setUnit(unit);
        product.setPurchaseCost(new BigDecimal("10.00"));
        product.setSellingPrice(new BigDecimal("15.00"));
        product.setMrp(new BigDecimal("18.00"));
        storedProduct = new AtomicReference<>(product);

        actor = new MarketFlowPrincipal(userId, "firebase-admin", "admin@example.com", "Store Admin", AppRole.ADMIN, null);

        when(products.findById(productId)).thenAnswer(invocation -> Optional.of(storedProduct.get()));
        when(products.existsBySkuIgnoreCase("RICE-001")).thenReturn(false);
        when(products.save(any(ProductEntity.class))).thenAnswer(invocation -> {
            ProductEntity saved = invocation.getArgument(0);
            if (saved.getId() == null) {
                try {
                    setId(saved, productId);
                } catch (ReflectiveOperationException exception) {
                    throw new AssertionError(exception);
                }
            }
            storedProduct.set(saved);
            return saved;
        });
        when(categories.findById(categoryId)).thenReturn(Optional.of(category));
        when(units.findById(unitId)).thenReturn(Optional.of(unit));
        when(users.findById(userId)).thenReturn(Optional.of(user));
        when(barcodes.findByProduct_IdAndPrimaryTrue(productId)).thenReturn(Optional.empty());
    }

    @Test
    void createStoresPriceFieldsAndRecordsInitialPriceHistory() {
        ProductResponse response = service.create(request(), actor);

        assertEquals(new BigDecimal("12.50"), response.purchaseCost());
        assertEquals(new BigDecimal("19.99"), response.sellingPrice());
        assertEquals(new BigDecimal("21.00"), response.mrp());

        ArgumentCaptor<ProductPriceHistoryEntity> history = ArgumentCaptor.forClass(ProductPriceHistoryEntity.class);
        verify(priceHistory).save(history.capture());
        assertEquals("INITIAL", history.getValue().getChangeType());
        assertEquals(new BigDecimal("12.50"), history.getValue().getNewPurchaseCost());
        assertEquals(new BigDecimal("19.99"), history.getValue().getNewSellingPrice());
        assertEquals(new BigDecimal("21.00"), history.getValue().getNewMrp());
    }

    @Test
    void updateWritesAllDatabasePriceFieldsAndRecordsTheirHistory() {
        ProductResponse response = service.update(productId, request(), actor);

        assertEquals(new BigDecimal("12.50"), response.purchaseCost());
        assertEquals(new BigDecimal("19.99"), response.sellingPrice());
        assertEquals(new BigDecimal("21.00"), response.mrp());

        ArgumentCaptor<ProductPriceHistoryEntity> history = ArgumentCaptor.forClass(ProductPriceHistoryEntity.class);
        verify(priceHistory).save(history.capture());
        assertEquals(new BigDecimal("10.00"), history.getValue().getOldPurchaseCost());
        assertEquals(new BigDecimal("12.50"), history.getValue().getNewPurchaseCost());
        assertEquals(new BigDecimal("15.00"), history.getValue().getOldSellingPrice());
        assertEquals(new BigDecimal("19.99"), history.getValue().getNewSellingPrice());
        assertEquals(new BigDecimal("18.00"), history.getValue().getOldMrp());
        assertEquals(new BigDecimal("21.00"), history.getValue().getNewMrp());
    }

    private ProductRequest request() {
        return new ProductRequest(
                "RICE-001", "Rice", null, categoryId, null, unitId, null, null,
                new BigDecimal("12.50"), new BigDecimal("19.99"), new BigDecimal("21.00"),
                BigDecimal.ZERO, null, true, false, false, false, null, null, null, null, false);
    }

    private static void setId(Object entity, UUID id) throws ReflectiveOperationException {
        Field field = entity.getClass().getDeclaredField("id");
        field.setAccessible(true);
        field.set(entity, id);
    }
}
