package com.marketflow.erp.products;

import com.marketflow.erp.security.MarketFlowPrincipal;
import com.marketflow.erp.security.Permission;
import com.marketflow.erp.security.RolePermissions;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/products")
public class ProductController {
    private final ProductService productService;

    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_PRODUCT_VIEW')")
    public Page<ProductResponse> list(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(required = false) Boolean active,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size,
            @AuthenticationPrincipal MarketFlowPrincipal principal) {
        boolean mayViewInactive = RolePermissions.has(principal.role(), Permission.PRODUCT_VIEW_INACTIVE);
        Boolean effectiveActive = mayViewInactive ? active : Boolean.TRUE;
        return productService.list(search, categoryId, effectiveActive, page, size, principal);
    }

    @GetMapping("/barcode/{barcode}")
    @PreAuthorize("hasAuthority('PERM_PRODUCT_VIEW')")
    public ProductResponse getByBarcode(@PathVariable String barcode,
                                        @AuthenticationPrincipal MarketFlowPrincipal principal) {
        return productService.getByBarcode(barcode, principal);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_PRODUCT_VIEW')")
    public ProductResponse get(@PathVariable UUID id,
                               @AuthenticationPrincipal MarketFlowPrincipal principal) {
        return productService.get(id, principal);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_PRODUCT_CREATE')")
    public ProductResponse create(@Valid @RequestBody ProductRequest request,
                                  @AuthenticationPrincipal MarketFlowPrincipal principal) {
        return productService.create(request, principal);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_PRODUCT_EDIT')")
    public ProductResponse update(@PathVariable UUID id, @Valid @RequestBody ProductRequest request,
                                  @AuthenticationPrincipal MarketFlowPrincipal principal) {
        return productService.update(id, request, principal);
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAuthority('PERM_PRODUCT_ARCHIVE')")
    public ProductResponse status(@PathVariable UUID id, @RequestParam boolean active,
                                  @AuthenticationPrincipal MarketFlowPrincipal principal) {
        return productService.setActive(id, active, principal);
    }

    @GetMapping("/{id}/price-history")
    @PreAuthorize("hasAuthority('PERM_PRODUCT_PRICE_HISTORY_VIEW')")
    public List<ProductPriceHistoryResponse> priceHistory(@PathVariable UUID id) {
        return productService.getPriceHistory(id);
    }
}
