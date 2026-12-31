package com.marketflow.erp;

import com.marketflow.erp.catalog.BrandEntity;
import com.marketflow.erp.customers.CustomerEntity;
import com.marketflow.erp.products.ProductEntity;
import com.marketflow.erp.staff.StaffProfileEntity;
import com.marketflow.erp.users.AppUserEntity;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.persistence.autoconfigure.EntityScan;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;

/**
 * Restrict Hibernate to entities verified against the current Neon production schema.
 * Legacy sales-return and loyalty entities are deliberately excluded until their mappings
 * are aligned with the existing canonical tables. Their raw JDBC operational APIs remain
 * the supported integration path where implemented.
 */
@SpringBootApplication
@EntityScan(basePackageClasses = {
        BrandEntity.class, ProductEntity.class, CustomerEntity.class,
        StaffProfileEntity.class, AppUserEntity.class
})
@EnableJpaRepositories(basePackages = {
        "com.marketflow.erp.catalog",
        "com.marketflow.erp.products",
        "com.marketflow.erp.customers",
        "com.marketflow.erp.staff",
        "com.marketflow.erp.users"
})
public class MarketFlowApiApplication {
    public static void main(String[] args) {
        SpringApplication.run(MarketFlowApiApplication.class, args);
    }
}
