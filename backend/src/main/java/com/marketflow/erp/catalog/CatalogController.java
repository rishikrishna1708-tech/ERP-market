package com.marketflow.erp.catalog;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/catalog")
public class CatalogController {
    private final CategoryRepository categories;
    private final BrandRepository brands;
    private final UnitRepository units;
    private final TaxRateRepository taxRates;

    public CatalogController(CategoryRepository categories, BrandRepository brands,
                             UnitRepository units, TaxRateRepository taxRates) {
        this.categories = categories;
        this.brands = brands;
        this.units = units;
        this.taxRates = taxRates;
    }

    @GetMapping("/categories")
    @PreAuthorize("hasAuthority('PERM_PRODUCT_VIEW')")
    public List<CategoryResponse> categories() {
        return categories.findAllByActiveTrueOrderByNameAsc().stream()
                .map(item -> new CategoryResponse(item.getId(), item.getName(), item.getSlug(),
                        item.getDescription(), item.getParentCategory() == null ? null : item.getParentCategory().getId()))
                .toList();
    }

    @PostMapping("/categories")
    @PreAuthorize("hasAuthority('PERM_CATALOG_MASTER_CREATE')")
    public CategoryResponse createCategory(@Valid @RequestBody CreateCategoryRequest request) {
        String slug = slugify(request.slug() == null || request.slug().isBlank() ? request.name() : request.slug());
        if (categories.existsBySlugIgnoreCase(slug)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A category with this slug already exists.");
        }
        CategoryEntity parent = request.parentCategoryId() == null ? null : categories.findById(request.parentCategoryId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Parent category was not found."));
        CategoryEntity saved = categories.save(new CategoryEntity(request.name().trim(), slug, request.description(), parent));
        return new CategoryResponse(saved.getId(), saved.getName(), saved.getSlug(), saved.getDescription(), parent == null ? null : parent.getId());
    }

    @GetMapping("/brands")
    @PreAuthorize("hasAuthority('PERM_PRODUCT_VIEW')")
    public List<BrandResponse> brands() {
        return brands.findAllByActiveTrueOrderByNameAsc().stream()
                .map(item -> new BrandResponse(item.getId(), item.getName(), item.getDescription())).toList();
    }

    @PostMapping("/brands")
    @PreAuthorize("hasAuthority('PERM_CATALOG_MASTER_CREATE')")
    public BrandResponse createBrand(@Valid @RequestBody CreateBrandRequest request) {
        if (brands.existsByNameIgnoreCase(request.name().trim())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A brand with this name already exists.");
        }
        BrandEntity saved = brands.save(new BrandEntity(request.name().trim(), request.description()));
        return new BrandResponse(saved.getId(), saved.getName(), saved.getDescription());
    }

    @GetMapping("/units")
    @PreAuthorize("hasAuthority('PERM_PRODUCT_VIEW')")
    public List<UnitResponse> units() {
        return units.findAllByActiveTrueOrderByNameAsc().stream()
                .map(item -> new UnitResponse(item.getId(), item.getCode(), item.getName(), item.getSymbol(),
                        item.isAllowsFractional(), item.getDecimalPlaces())).toList();
    }

    @PostMapping("/units")
    @PreAuthorize("hasAuthority('PERM_CATALOG_MASTER_CREATE')")
    public UnitResponse createUnit(@Valid @RequestBody CreateUnitRequest request) {
        if (units.findByCodeIgnoreCase(request.code().trim()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A unit with this code already exists.");
        }
        short places = (short) (request.allowsFractional() ? request.decimalPlaces() : 0);
        UnitEntity saved = units.save(new UnitEntity(request.code().trim().toUpperCase(), request.name().trim(),
                request.symbol().trim(), request.allowsFractional(), places));
        return new UnitResponse(saved.getId(), saved.getCode(), saved.getName(), saved.getSymbol(),
                saved.isAllowsFractional(), saved.getDecimalPlaces());
    }

    @GetMapping("/tax-rates")
    @PreAuthorize("hasAuthority('PERM_PRODUCT_VIEW')")
    public List<TaxRateResponse> taxRates() {
        return taxRates.findAllByActiveTrueOrderByGstRateAsc().stream()
                .map(item -> new TaxRateResponse(item.getId(), item.getName(), item.getGstRate(), item.getCgstRate(),
                        item.getSgstRate(), item.getIgstRate(), item.getEffectiveFrom(), item.getEffectiveTo())).toList();
    }

    @PostMapping("/tax-rates")
    @PreAuthorize("hasAuthority('PERM_TAX_RATE_CREATE')")
    public TaxRateResponse createTaxRate(@Valid @RequestBody CreateTaxRateRequest request) {
        BigDecimal split = request.cgstRate().add(request.sgstRate());
        if (split.compareTo(request.gstRate()) != 0 || request.igstRate().compareTo(request.gstRate()) != 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "For this store configuration, CGST + SGST and IGST must each equal the total GST rate.");
        }
        LocalDate from = request.effectiveFrom() == null ? LocalDate.now() : request.effectiveFrom();
        TaxRateEntity saved = taxRates.save(new TaxRateEntity(request.name().trim(), request.gstRate(),
                request.cgstRate(), request.sgstRate(), request.igstRate(), from, request.effectiveTo()));
        return new TaxRateResponse(saved.getId(), saved.getName(), saved.getGstRate(), saved.getCgstRate(),
                saved.getSgstRate(), saved.getIgstRate(), saved.getEffectiveFrom(), saved.getEffectiveTo());
    }

    private static String slugify(String input) {
        return input.trim().toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
    }

    public record CreateCategoryRequest(@NotBlank @Size(max = 100) String name,
                                        @Size(max = 120) String slug,
                                        String description,
                                        UUID parentCategoryId) { }
    public record CategoryResponse(UUID id, String name, String slug, String description, UUID parentCategoryId) { }

    public record CreateBrandRequest(@NotBlank @Size(max = 120) String name, String description) { }
    public record BrandResponse(UUID id, String name, String description) { }

    public record CreateUnitRequest(@NotBlank @Size(max = 20) String code,
                                    @NotBlank @Size(max = 60) String name,
                                    @NotBlank @Size(max = 16) String symbol,
                                    boolean allowsFractional,
                                    @NotNull @Min(0) @Max(3) Integer decimalPlaces) { }
    public record UnitResponse(UUID id, String code, String name, String symbol,
                               boolean allowsFractional, short decimalPlaces) { }

    public record CreateTaxRateRequest(@NotBlank @Size(max = 80) String name,
                                       @NotNull @DecimalMin("0.00") @DecimalMax("100.00") BigDecimal gstRate,
                                       @NotNull @DecimalMin("0.00") @DecimalMax("100.00") BigDecimal cgstRate,
                                       @NotNull @DecimalMin("0.00") @DecimalMax("100.00") BigDecimal sgstRate,
                                       @NotNull @DecimalMin("0.00") @DecimalMax("100.00") BigDecimal igstRate,
                                       LocalDate effectiveFrom, LocalDate effectiveTo) { }
    public record TaxRateResponse(UUID id, String name, BigDecimal gstRate, BigDecimal cgstRate,
                                  BigDecimal sgstRate, BigDecimal igstRate,
                                  LocalDate effectiveFrom, LocalDate effectiveTo) { }
}
