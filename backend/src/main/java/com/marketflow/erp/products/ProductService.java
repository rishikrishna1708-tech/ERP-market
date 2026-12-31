package com.marketflow.erp.products;

import com.marketflow.erp.audit.AuditLogService;
import com.marketflow.erp.catalog.BrandEntity;
import com.marketflow.erp.catalog.BrandRepository;
import com.marketflow.erp.catalog.CategoryEntity;
import com.marketflow.erp.catalog.CategoryRepository;
import com.marketflow.erp.catalog.TaxRateEntity;
import com.marketflow.erp.catalog.TaxRateRepository;
import com.marketflow.erp.catalog.UnitEntity;
import com.marketflow.erp.catalog.UnitRepository;
import com.marketflow.erp.security.MarketFlowPrincipal;
import com.marketflow.erp.security.Permission;
import com.marketflow.erp.security.RolePermissions;
import com.marketflow.erp.users.AppUserEntity;
import com.marketflow.erp.users.AppUserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ProductService {
    private final ProductRepository products;
    private final CategoryRepository categories;
    private final BrandRepository brands;
    private final UnitRepository units;
    private final TaxRateRepository taxRates;
    private final ProductBarcodeRepository barcodes;
    private final ProductPriceHistoryRepository priceHistory;
    private final AppUserRepository users;
    private final AuditLogService auditLog;

    public ProductService(ProductRepository products, CategoryRepository categories,
                          BrandRepository brands, UnitRepository units, TaxRateRepository taxRates,
                          ProductBarcodeRepository barcodes, ProductPriceHistoryRepository priceHistory,
                          AppUserRepository users, AuditLogService auditLog) {
        this.products = products;
        this.categories = categories;
        this.brands = brands;
        this.units = units;
        this.taxRates = taxRates;
        this.barcodes = barcodes;
        this.priceHistory = priceHistory;
        this.users = users;
        this.auditLog = auditLog;
    }

    @Transactional(readOnly = true)
    public Page<ProductResponse> list(String search, UUID categoryId, Boolean active, int page, int size, MarketFlowPrincipal actor) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 100));
        Page<ProductEntity> results = products.searchProducts(
                search == null ? null : search.trim(), categoryId, active,
                PageRequest.of(safePage, safeSize));
        Collection<UUID> ids = results.getContent().stream().map(ProductEntity::getId).toList();
        Map<UUID, ProductBarcodeEntity> primaryBarcodes = ids.isEmpty() ? Map.of()
                : barcodes.findByProduct_IdInAndPrimaryTrue(ids).stream()
                    .collect(Collectors.toMap(item -> item.getProduct().getId(), Function.identity()));
        return results.map(product -> toResponse(product, primaryBarcodes.get(product.getId()), actor));
    }

    @Transactional(readOnly = true)
    public ProductResponse get(UUID id, MarketFlowPrincipal actor) {
        ProductEntity product = findProduct(id);
        if (!product.isActive() && !canViewInactive(actor)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Product was not found.");
        }
        return toResponse(product, barcodes.findByProduct_IdAndPrimaryTrue(id).orElse(null), actor);
    }

    @Transactional(readOnly = true)
    public ProductResponse getByBarcode(String barcode, MarketFlowPrincipal actor) {
        ProductBarcodeEntity barcodeEntity = barcodes.findByBarcode(barcode.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No product is registered for this barcode."));
        ProductEntity product = barcodeEntity.getProduct();
        if (!product.isActive() && !canViewInactive(actor)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Product was not found.");
        }
        return toResponse(product, barcodes.findByProduct_IdAndPrimaryTrue(product.getId()).orElse(null), actor);
    }

    @Transactional
    public ProductResponse create(ProductRequest request, MarketFlowPrincipal actor) {
        requirePermission(actor, Permission.PRODUCT_CREATE);
        String sku = normalizeSku(request.sku());
        if (products.existsBySkuIgnoreCase(sku)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A product with this SKU already exists.");
        }
        ProductEntity product = new ProductEntity();
        applyRequest(product, request, actor, true);
        ProductEntity saved = products.save(product);
        upsertBarcode(saved, request.barcode(), request.barcodeType());
        priceHistory.save(new ProductPriceHistoryEntity(saved, "INITIAL", null, saved.getPurchaseCost(),
                null, saved.getSellingPrice(), null, saved.getMrp(), findUser(actor.userId()), "Initial product pricing"));
        auditLog.record(actor.userId(), "PRODUCT_CREATED", "PRODUCT", saved.getId(), null,
                Map.of("sku", saved.getSku(), "name", saved.getName(), "sellingPrice", saved.getSellingPrice()));
        return get(saved.getId(), actor);
    }

    @Transactional
    public ProductResponse update(UUID id, ProductRequest request, MarketFlowPrincipal actor) {
        requirePermission(actor, Permission.PRODUCT_EDIT);
        ProductEntity product = findProduct(id);
        String sku = normalizeSku(request.sku());
        if (!product.getSku().equalsIgnoreCase(sku) && products.existsBySkuIgnoreCase(sku)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A product with this SKU already exists.");
        }

        BigDecimal oldCost = product.getPurchaseCost();
        BigDecimal oldSelling = product.getSellingPrice();
        BigDecimal oldMrp = product.getMrp();
        applyRequest(product, request, actor, false);
        ProductEntity saved = products.save(product);

        if (changed(oldCost, saved.getPurchaseCost()) || changed(oldSelling, saved.getSellingPrice()) || changed(oldMrp, saved.getMrp())) {
            priceHistory.save(new ProductPriceHistoryEntity(saved, "BULK_UPDATE",
                    oldCost, saved.getPurchaseCost(), oldSelling, saved.getSellingPrice(), oldMrp, saved.getMrp(),
                    findUser(actor.userId()), "Product price details updated"));
        }
        upsertBarcode(saved, request.barcode(), request.barcodeType());
        auditLog.record(actor.userId(), "PRODUCT_UPDATED", "PRODUCT", saved.getId(),
                Map.of("sellingPrice", oldSelling),
                Map.of("sku", saved.getSku(), "sellingPrice", saved.getSellingPrice()));
        return get(saved.getId(), actor);
    }

    @Transactional
    public ProductResponse setActive(UUID id, boolean active, MarketFlowPrincipal actor) {
        requirePermission(actor, Permission.PRODUCT_ARCHIVE);
        ProductEntity product = findProduct(id);
        if (active) {
            validateBillingReady(product.getHsnCode(), product.getSellingPrice(), product.getTaxRate());
        }
        boolean oldActive = product.isActive();
        product.setActive(active);
        product.setCatalogStatus(active ? "READY" : "REVIEW_REQUIRED");
        products.save(product);
        auditLog.record(actor.userId(), active ? "PRODUCT_ACTIVATED" : "PRODUCT_ARCHIVED", "PRODUCT", id,
                Map.of("active", oldActive), Map.of("active", active, "sku", product.getSku()));
        return get(id, actor);
    }

    @Transactional(readOnly = true)
    public java.util.List<ProductPriceHistoryResponse> getPriceHistory(UUID productId) {
        if (!products.existsById(productId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Product was not found.");
        }
        return priceHistory.findTop50ByProduct_IdOrderByEffectiveAtDesc(productId).stream()
                .map(item -> new ProductPriceHistoryResponse(item.getId(), item.getChangeType(),
                        item.getOldPurchaseCost(), item.getNewPurchaseCost(), item.getOldSellingPrice(),
                        item.getNewSellingPrice(), item.getOldMrp(), item.getNewMrp(),
                        item.getEffectiveAt(), item.getChangedBy() == null ? "System" : item.getChangedBy().getDisplayName(), item.getNote()))
                .toList();
    }

    private void applyRequest(ProductEntity product, ProductRequest request, MarketFlowPrincipal actor, boolean creating) {
        CategoryEntity category = categories.findById(request.categoryId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected category was not found."));
        UnitEntity unit = units.findById(request.unitId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected unit was not found."));
        BrandEntity brand = request.brandId() == null ? null : brands.findById(request.brandId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected brand was not found."));
        TaxRateEntity taxRate = request.taxRateId() == null ? null : taxRates.findById(request.taxRateId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected tax rate was not found."));

        boolean active = request.active() == null ? (!creating && product.isActive()) : request.active();
        if (active) {
            validateBillingReady(request.hsnCode(), request.sellingPrice(), taxRate);
        }
        if (request.mrp() != null && request.mrp().compareTo(request.sellingPrice()) < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "MRP cannot be lower than the selling price.");
        }
        if (request.targetStock() != null && request.targetStock().compareTo(request.reorderLevel()) < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Target stock must be at least the reorder level.");
        }
        if (!unit.isAllowsFractional() && (hasFraction(request.reorderLevel()) || hasFraction(request.targetStock()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This unit only accepts whole-number stock thresholds.");
        }

        product.setSku(normalizeSku(request.sku()));
        product.setName(request.name().trim());
        product.setDescription(blankToNull(request.description()));
        product.setCategory(category);
        product.setBrand(brand);
        product.setUnit(unit);
        product.setTaxRate(taxRate);
        product.setHsnCode(blankToNull(request.hsnCode()));
        product.setPurchaseCost(request.purchaseCost());
        product.setSellingPrice(request.sellingPrice());
        product.setMrp(request.mrp());
        product.setReorderLevel(request.reorderLevel());
        product.setTargetStock(request.targetStock());
        product.setTrackBatch(request.trackBatch());
        product.setTrackExpiry(request.trackExpiry());
        product.setWeighable(request.weighable());
        product.setAllowPriceOverride(request.allowPriceOverride());
        product.setPackSizeText(blankToNull(request.packSizeText()));
        product.setImageUrl(blankToNull(request.imageUrl()));
        product.setActive(active);
        product.setCatalogStatus(active ? "READY" : "REVIEW_REQUIRED");
        if (creating) product.setCreatedBy(findUser(actor.userId()));
    }

    private void upsertBarcode(ProductEntity product, String barcodeValue, String barcodeType) {
        ProductBarcodeEntity current = barcodes.findByProduct_IdAndPrimaryTrue(product.getId()).orElse(null);
        if (barcodeValue == null || barcodeValue.isBlank()) {
            if (current != null) barcodes.delete(current);
            return;
        }
        String barcode = barcodeValue.trim();
        if (current != null && current.getBarcode().equals(barcode)) {
            current.setBarcodeType(normalizeBarcodeType(barcodeType));
            return;
        }
        ProductBarcodeEntity existing = barcodes.findByBarcode(barcode).orElse(null);
        if (existing != null && !existing.getProduct().getId().equals(product.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This barcode is already assigned to another product.");
        }
        if (current != null) {
            current.setPrimary(false);
            barcodes.save(current);
        }
        if (existing == null) {
            barcodes.save(new ProductBarcodeEntity(product, barcode, normalizeBarcodeType(barcodeType), true));
        } else {
            existing.setPrimary(true);
            existing.setBarcodeType(normalizeBarcodeType(barcodeType));
            barcodes.save(existing);
        }
    }

    private void validateBillingReady(String hsnCode, BigDecimal sellingPrice, TaxRateEntity taxRate) {
        if (sellingPrice == null || sellingPrice.signum() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A positive verified selling price is required before a product can be activated for billing.");
        }
        if (hsnCode == null || hsnCode.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A verified HSN code is required before a product can be activated for billing.");
        }
        if (taxRate == null || !taxRate.isActive()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Select an active GST/tax rate before activating this product. Use a verified zero-rate record only when applicable.");
        }
        java.time.LocalDate today = java.time.LocalDate.now();
        if (taxRate.getEffectiveFrom() == null || taxRate.getEffectiveFrom().isAfter(today)
                || (taxRate.getEffectiveTo() != null && taxRate.getEffectiveTo().isBefore(today))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "The selected GST/tax rate is not effective today.");
        }
    }

    private ProductEntity findProduct(UUID id) {
        return products.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product was not found."));
    }

    private AppUserEntity findUser(UUID id) {
        return users.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Signed-in user was not found."));
    }

    private boolean canViewInactive(MarketFlowPrincipal actor) {
        return actor != null && RolePermissions.has(actor.role(), Permission.PRODUCT_VIEW_INACTIVE);
    }

    private void requirePermission(MarketFlowPrincipal actor, Permission permission) {
        if (actor == null || !RolePermissions.has(actor.role(), permission)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have permission to perform this product action.");
        }
    }

    private ProductResponse toResponse(ProductEntity p, ProductBarcodeEntity barcode, MarketFlowPrincipal actor) {
        boolean canViewCost = actor != null && RolePermissions.has(actor.role(), Permission.PRODUCT_VIEW_COST);
        return new ProductResponse(p.getId(), p.getSku(), barcode == null ? null : barcode.getBarcode(),
                barcode == null ? null : barcode.getBarcodeType(), p.getName(), p.getDescription(), p.getCategory().getId(), p.getCategory().getName(),
                p.getBrand() == null ? null : p.getBrand().getId(), p.getBrand() == null ? null : p.getBrand().getName(),
                p.getUnit().getId(), p.getUnit().getName(), p.getUnit().getSymbol(),
                p.getUnit().isAllowsFractional(), p.getUnit().getDecimalPlaces(),
                p.getTaxRate() == null ? null : p.getTaxRate().getId(),
                p.getTaxRate() == null ? null : p.getTaxRate().getName(),
                p.getTaxRate() == null ? null : p.getTaxRate().getGstRate(),
                p.getHsnCode(), canViewCost ? p.getPurchaseCost() : null, p.getSellingPrice(), p.getMrp(),
                p.getReorderLevel(), p.getTargetStock(), p.isTrackBatch(), p.isTrackExpiry(),
                p.isWeighable(), p.isAllowPriceOverride(), p.getPackSizeText(), p.getImageUrl(), p.getCatalogStatus(),
                p.isActive(), p.getCreatedAt(), p.getUpdatedAt());
    }

    private static boolean changed(BigDecimal a, BigDecimal b) {
        if (a == null || b == null) return a != b;
        return a.compareTo(b) != 0;
    }

    private static boolean hasFraction(BigDecimal value) {
        return value != null && value.stripTrailingZeros().scale() > 0;
    }

    private static String normalizeSku(String sku) { return sku.trim().toUpperCase(); }
    private static String normalizeBarcodeType(String type) { return type == null || type.isBlank() ? "EAN13" : type.trim().toUpperCase(); }
    private static String blankToNull(String value) { return value == null || value.isBlank() ? null : value.trim(); }
}
