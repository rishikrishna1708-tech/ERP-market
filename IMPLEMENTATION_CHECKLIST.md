# MarketFlow ERP - Implementation Checklist

**Specification**: 23-point comprehensive supermarket management system  
**Date**: 2026-12-23  
**Current State**: Phase 1 Audit Complete - Both backend (port 8080) and frontend (port 5173) running

---

## Phase 1: Repository Audit ✅ COMPLETE

### Frontend Pages Examined (15 pages)
- ✅ `Dashboard.tsx` - Main dashboard with KPI cards, revenue trends
- ✅ `RevenueChart.tsx` - Revenue visualization
- ✅ `RoleDashboard.tsx` - Role-specific views
- ✅ `OperationsWorkspacePage.tsx` (81KB) - **Main workspace** with 7 modules: Inventory, Purchases, Sales, Expenses, Accounts, Reports, POS, Settings
- ✅ `LiveProductsPage.tsx` - Product catalog
- ✅ `LiveCustomersPage.tsx` - Customer management
- ✅ `StaffManagementPage.tsx` - Staff CRUD, roles
- ✅ `StaffOperationsPage.tsx` - Attendance, shifts, payroll
- ✅ `EmployeeLoginActivityPage.tsx` - Session monitoring
- ✅ `RiskFraudAnalysisPage.tsx` - Fraud detection
- ✅ `CustomerAccountsPanel.tsx` - Customer accounts
- ✅ `HelpSupportPage.tsx` - Help center
- ✅ `SignInPage.tsx` - Firebase authentication
- ✅ `AccessDeniedPage.tsx` - Permission handling
- ✅ `ModuleConnectionPending.tsx` - Module loading state

### Backend Controllers & Services Examined (12 modules)
| Module | Controller | Service | Status |
|--------|-----------|---------|--------|
| Products | ✅ ProductController | ✅ ProductService | Complete |
| Catalog | ✅ CatalogController | (via CatalogService) | Complete (CRUD) |
| Customers | ✅ CustomerController | ✅ CustomerService | Complete |
| Loyalty | ✅ LoyaltyController | ✅ LoyaltyService | Legacy profile |
| Returns | ✅ ReturnsController | ✅ ReturnsService | Legacy profile |
| Staff | ✅ StaffController | ✅ StaffService | Complete (CRUD + auth) |
| Operations | ✅ RetailOperationsController | ✅ RetailOperationsService | **Large** (1609 lines) |
| Dashboard | ✅ DashboardController | ✅ DashboardService | Complete |
| Auth | ✅ AuthController | (via AuthSessionService) | Complete |
| Activity | ✅ EmployeeLoginActivityController | (direct JDBC) | Complete |
| Store | ✅ StoreController | (direct JDBC) | Complete |
| Security | (filters/guards) | AuthSessionService, WorkspaceSecurityEventService | Complete |

### Missing Backend Modules (Not Found)
| Module | Required by Spec | Priority |
|--------|-----------------|----------|
| **Expense** | Spec §9 | HIGH |
| **Finance/Accounts** | Spec §10 | HIGH |
| **POS/Sales** | Spec §3, §11 | HIGH |
| **Purchase/Supplier** | Spec §6 | HIGH |
| **Reports/Analytics** | Spec §11 (26 types) | HIGH |
| **Attendance/Shifts** | Spec §8 | MEDIUM |

### Database Migrations
- ❌ **No Flyway/Liquibase migration files found** - Must create additive-only migrations
- Schema defined via JPA entities only (spring.jpa.hibernate.ddl-auto=validate)

---

## Phase 2: Design System & Dashboard Redesign (Spec §1-2)

### 2.1 MarketFlow Design System
- [ ] **Color Palette**: Deep teal #0D3B3B primary, warm amber #C8962E accent, slate grays, semantic tokens
- [ ] **Typography**: Inter (UI), JetBrains Mono (data), Space Grotesk (headlines) via CSS variables
- [ ] **Spacing Scale**: 4px base, 0-8 step scale
- [ ] **Border Radius**: xs=4px, sm=8px, md=12px, lg=16px, xl=24px, full=9999px
- [ ] **Elevation**: 3 levels (card, elevated, modal) with CSS box-shadow tokens
- [ ] **Motion**: 150ms micro, 250ms standard, 350ms page; prefers-reduced-motion support
- [ ] **Component Library**: Button, Card, Table, Modal, Form, Select, Tabs, Tooltip, Toast, Badge, Avatar, StatTile, ChartContainer, DataGrid, CommandPalette, Sidebar, Breadcrumb, EmptyState, Skeleton, Toaster

### 2.2 Exceptional Business Dashboard (Spec §2)
- [ ] **Financial Performance** row: Net Revenue, Gross Profit, Gross Margin %, Avg Basket, YoY/QoQ/DoD
- [ ] **Visual Analytics**: Revenue sparkline (30d), Payment mix donut, Category contribution stacked bar
- [ ] **Retail Intelligence**: Stock health (OK/Low/Critical/Expired), Top 10 by profit, Bottom 10 by velocity, Expiry risk (0-3/4-7/8-30d), Shrinkage estimate
- [ ] **Live Activity**: Last 5 sales (toast-style), Open POs, Staff on shift, System alerts
- [ ] **Time-period picker**: Today/MTD/QTD/YTD/Custom with IST anchoring
- [ ] **Responsive**: 1-col <640, 2-col 640-1024, 4-col >1024
- [ ] **Loading**: Skeletons per widget, staggered 50ms
- [ ] **Accessibility**: ARIA live regions, keyboard nav, color-contrast AA

---

## Phase 3: Complete POS System (Spec §3)

### 3.1 POS Screen (Full-screen, keyboard-optimized)
- [ ] Left: Product grid (searchable, category-filterable, barcode scannable)
- [ ] Right: Cart panel (qty inline edit, line discount, remove, subtotal, tax, grand total)
- [ ] Bottom bar: Payment tender (Cash/UPI/Card/Split), Customer attach, Hold/Recall, Discount, Notes, Complete Sale
- [ ] **Barcode Scanning**: QuaggaJS/Web Barcode API, camera fallback, manual entry, sound/haptic feedback
- [ ] **FEFO Batch Allocation**: Auto-pick earliest expiry batch per line
- [ ] **Offline Queue**: IndexedDB queue, background sync on reconnect
- [ ] **Receipt**: Thermal 58/80mm ESC/POS, GSTIN, HSN, QR (invoice verify), logo, return policy
- [ ] **Shift Management**: Open/Close with float, X/Z reports, blind close option

### 3.2 Payment Integration
- [ ] Cash (auto change calc)
- [ ] UPI (QR intent / static QR)
- [ ] Card (simulated terminal)
- [ ] Split tender (multiple methods per sale)
- [ ] Rounding rules (INR 0.50/1.00)

---

## Phase 4: Product/Catalogue Management (Spec §4)

### Current State: ✅ Backend complete, Frontend (LiveProductsPage) exists
- [ ] **Enhancements needed**: 
  - [ ] Variant matrix (size/color/flavor) with shared base SKU
  - [ ] Composite/BOM products (kits, bundles)
  - [ ] Rich product cards: image gallery, batch badges, margin badge, stock sparkline
  - [ ] Bulk CSV import/export with validation preview
  - [ ] Duplicate detection (name/SKU/barcode fuzzy match)
  - [ ] ~100 realistic demo products across categories (dairy, produce, FMCG, beverages, snacks, household, personal care, bakery, frozen, staples)

---

## Phase 5: Advanced Inventory (Spec §5)

### Current State: ✅ OperationsWorkspacePage has comprehensive stock adjustment
- [ ] **Stock Adjustment**: ✅ Reason codes, batch/expiry selection, ref number, notes, audit trail
- [ ] **Batch/Expiry Tracking**: ✅ Backend entities exist (ProductEntity has batch/expiry)
- [ ] **Stock Transfers**: ❌ (single-store only per spec)
- [ ] **Cycle Count**: ❌ Physical count sheets, variance report, approval
- [ ] **Write-off/Wastage**: ❌ Damage, expiry, theft, donation with reason codes & photo
- [ ] **Smart Replenishment**: ❌ Forecast (7/30d), safety stock, reorder point, PO draft generation
- [ ] **Expiry Intelligence**: ❌ Dashboard widget, auto-discount rules (30/15/7/3d), donation/removal workflow
- [ ] **Valuation**: ❌ FIFO/WAC toggle, COGS per batch, GL posting preview

---

## Phase 6: Purchase & Supplier Management (Spec §6)

### Current State: ⚠️ OperationsWorkspacePage has Purchases tab but NO backend
- [ ] **Supplier Master**: ✅ Frontend has supplier management; ❌ Backend missing
- [ ] **Purchase Order**: Draft → Sent → Partial Received → Completed/Cancelled
- [ ] **GRN (Goods Receipt Note)**: Batch/expiry capture, qty variance, quality check, auto-stock + GL accrual
- [ ] **Three-way Match**: PO ↔ GRN ↔ Invoice (amount, qty, rate tolerance)
- [ ] **Supplier Payments**: Advances, credit terms, aging, TDS, payment run
- [ ] **Supplier Portal**: ❌ Optional - share PO/GRN status via secure link
- [ ] **Catalog Integration**: ❌ Auto-create products from GRN with approval

---

## Phase 7: Customer & Loyalty (Spec §7)

### Current State: ✅ Customer + Loyalty backend complete (legacy-compat), LiveCustomersPage exists
- [ ] **Enhancements**:
  - [ ] Customer 360: Timeline (sales, returns, loyalty, notes, comms)
  - [ ] Tiered Loyalty: Bronze/Silver/Gold/Platinum with spend thresholds
  - [ ] Points: Earn on net sale, expiry, redemption at checkout, manual adjust + audit
  - [ ] Campaigns: Birthday, inactive win-back, category promo, coupon codes
  - [ ] Communication: WhatsApp/SMS/Email templates (Twilio/Gupshup), consent log
  - [ ] Household/Account linking

---

## Phase 8: Staff, Attendance & Shifts (Spec §8)

### Current State: ✅ Staff CRUD + StaffOperationsPage (attendance, shifts, payroll) - NO backend for attendance/shifts/payroll
- [ ] **Attendance**: Check-in/out (geofence optional), biometric placeholder, late/early/OT rules
- [ ] **Shift Scheduling**: Templates, weekly roster, swap requests, approval, coverage heatmap
- [ ] **Payroll**: Periods, salary components (basic, HRA, allowances, OT, deductions), draft→approve→pay, payslip PDF, statutory (PF, ESI, PT, TDS), bank file (NACH/ISO20022)
- [ ] **Leave**: Types, balance, request/approve, calendar view
- [ ] **Documents**: Contracts, ID proofs, certifications with expiry alerts

---

## Phase 9: Expense Management (Spec §9)

### Current State: ❌ **NO BACKEND** (ExpenseController, ExpenseService, Expense entities missing)
- [ ] **Chart of Accounts**: 5-types (Asset/Liability/Equity/Income/Expense), hierarchical codes, open/close periods
- [ ] **Expense Entry**: Vendor, category, project, GSTIN, invoice upload, tax split (CGST/SGST/IGST), payment method, advance adjust
- [ ] **Recurring Expenses**: Templates (rent, utilities, subscriptions), auto-post, approval workflow
- [ ] **Petty Cash**: Float, vouchers, replenishment, surprise count
- [ ] **Approval Matrix**: Amount-based, department-based, multi-level
- [ ] **TDS/TCS**: Section mapping, auto-deduct, Form 26Q/27Q export

---

## Phase 10: Finance & Reconciliation (Spec §10)

### Current State: ❌ **NO BACKEND** (FinanceController, FinanceService missing)
- [ ] **General Ledger**: Double-entry, journal vouchers (manual, reversing, recurring), trial balance, PL, BS
- [ ] **Bank Reconciliation**: Statement import (CSV/OFX), auto-match rules, unmatched queue, adjustment entries
- [ ] **GST**: GSTR-1 (B2B, B2C, CDNR, exports), GSTR-3B, e-invoice (IRN/QR), HSN summary, ITC reconciliation
- [ ] **TDS/TCS**: Challan generation (ITNS 281), Form 16/16A, quarterly statements
- [ ] **Financial Close**: Period lock, checklist, reversing journals, audit trail freeze
- [ ] **Multi-currency**: ❌ Optional (spec says single-store INR only)

---

## Phase 11: Advanced Reports & Analytics (Spec §11)

### Current State: ✅ DashboardService has basic metrics, ❌ NO dedicated Reports module
- [ ] **Sales (7)**: Daily summary, Hourly heatmap, Category/brand/product drill, Payment mix, Discount effectiveness, Return rate, Customer cohort retention
- [ ] **Inventory (6)**: Stock on hand, Ageing (0-30/31-60/61-90/90+), Expiry calendar, Batch traceability, Shrinkage/wastage, Turnover & GMROI
- [ ] **Purchasing (4)**: PO aging, GRN vs Invoice variance, Supplier scorecard (OTIF, quality, price), Spend by category
- [ ] **Customer (4)**: RFM segments, LTV/CAC, Loyalty liability, Campaign ROI
- [ ] **Staff (3)**: Sales per hour, Attendance compliance, Payroll cost %
- [ ] **Finance (2)**: Cash flow forecast, P&L by department/category
- [ ] **Export**: PDF (A4, letter), Excel (pivot-ready), CSV, Scheduled email (cron)
- [ ] **Embedding**: ❌ Optional - iframe tokens for external BI

---

## Phase 12: Demo Data (Spec §12)

### Period: Sep 23, 2026 - Dec 23, 2026 (3 months)
- [ ] **Shop Settings**: 1 store (name, address, GSTIN, currency=INR, timezone=Asia/Kolkata)
- [ ] **Catalog**: ~100 products across 10 categories, 15 brands, 8 units, 5 tax rates (0%, 5%, 12%, 18%, 28%)
- [ ] **Suppliers**: 12-15 suppliers with terms, contact, GSTIN
- [ ] **Customers**: 500+ customers, 30% loyalty enrolled, 4 tiers
- [ ] **Staff**: 12-15 employees (1 Admin, 2 Managers, 4 Cashiers, 3 Inventory, 2 Accounts, 3 Part-time)
- [ ] **Purchases**: 40-50 POs, 80-100 GRNs with batch/expiry
- [ ] **Sales**: ~12,000 transactions (~130/day), realistic basket sizes, payment mix (Cash 40%, UPI 35%, Card 25%), returns ~2%
- [ ] **Inventory**: 200+ adjustments, 50 wastage, 30 expiry write-offs
- [ ] **Expenses**: 200+ entries across 15 categories, recurring rent/utilities
- [ ] **Payroll**: 3 periods, full statutory calc
- [ ] **GST**: Valid HSN, invoice sequences, e-invoice IRNs
- [ ] **Sessions**: 3 months login activity, realistic idle/forced logouts
- [ ] **Audit Trail**: Every mutation logged with actor, before/after, IP, user-agent

---

## Phase 13: Authentication, Roles & Session Security (Spec §13)

### Current State: ✅ **Largely Complete**
- [ ] Firebase Auth + Admin SDK verification ✅
- [ ] JWT → MarketFlowPrincipal with roles/permissions ✅
- [ ] 69 Permissions enum ✅
- [ ] 5 Roles with matrix: ADMIN, MANAGER, CASHIER, ACCOUNTANT, INVENTORY_STAFF ✅
- [ ] Session management (30-min idle, 12hr hard, revocation, concurrent limit) ✅
- [ ] Workspace validation (role → portal mapping) ✅
- [ ] Security events (mismatch, brute force, concurrent, geo-anomaly) ✅
- [ ] Password change required flow ✅
- [ ] Admin bootstrap process ✅

### Enhancements needed:
- [ ] MFA (TOTP) for ADMIN/MANAGER
- [ ] Session device fingerprinting
- [ ] IP allowlist for admin portal

---

## Phase 14: Premium Features (Spec §14)

| Feature | Status | Notes |
|---------|--------|-------|
| **Command Palette** (⌘K) | ❌ | Global search, actions, navigation, recent entities |
| **Global Search** | ❌ | Debounced, indexed (products, customers, invoices, POs, staff, expenses, settings) |
| **Notification Center** | ❌ | Bell icon, real-time (SSE/WS), categories, mark read, archive, toast fallback |
| **Smart Replenishment** | ❌ | Forecast → PO draft, safety stock, lead time, supplier min qty |
| **Profitability Intelligence** | ❌ | Product/customer/channel/time contribution margin, what-if simulator |
| **Expiry Intelligence** | ❌ | Calendar, auto-discount rules, donation workflow, waste dashboard |
| **Audit Trail Explorer** | ❌ | Filterable, exportable, entity timeline, diff view |
| **System Health** | ❌ | DB latency, API p95, error rate, queue depth, sync status, cache hit ratio |

---

## Phase 15: Backend API Completion (Spec §15)

### Missing Controllers/Services to Create:
- [ ] **ExpenseController** + **ExpenseService** + Entities (Expense, ExpenseCategory, RecurringExpense)
- [ ] **FinanceController** + **FinanceService** + Entities (Account, JournalEntry, JournalLine, BankStatement, Reconciliation, GSTReturn)
- [ ] **PosController** + **PosService** + Entities (Sale, SaleItem, Payment, Shift, ShiftFloat)
- [ ] **PurchaseController** + **PurchaseService** + Entities (Supplier, PurchaseOrder, POLine, GRN, GRNLine, SupplierInvoice, SupplierPayment)
- [ ] **ReportsController** + **ReportsService** (26 report types)
- [ ] **AttendanceController** + **AttendanceService** + Entities (Attendance, Shift, ShiftAssignment, Leave, LeaveBalance)
- [ ] **PayrollController** + **PayrollService** + Entities (PayrollPeriod, PayrollRecord, PayrollComponent, StatutoryDeduction)

### Integration:
- [ ] All endpoints under `/api/v1/*` with OpenAPI/Swagger
- [ ] Consistent error format (RFC 7807)
- [ ] Request validation (Jakarta Bean Validation)
- [ ] Permission checks on every mutating endpoint
- [ ] Audit logging on every create/update/delete
- [ ] Idempotency keys for payments/GRN
- [ ] Rate limiting (per-user, per-endpoint)

---

## Phase 16: Database Migrations (Spec §16)

### Strategy: Additive-only, preserve existing data
- [ ] **Flyway** (preferred) or Liquibase setup
- [ ] Baseline migration (V1__baseline.sql) from current JPA schema
- [ ] V2+ migrations for each new module:
  - V2__expense_schema.sql
  - V3__finance_schema.sql
  - V4__pos_schema.sql
  - V5__purchase_schema.sql
  - V6__attendance_payroll_schema.sql
  - V7__reports_views.sql (materialized views for analytics)
  - V8__demo_data.sql (3-month realistic dataset)
  - V9__indexes_performance.sql
  - V10__audit_partitioning.sql
- [ ] **Run on startup**: `spring.flyway.locations=classpath:db/migration`
- [ ] **Rollback strategy**: Only backward-compatible migrations (no DROP COLUMN)

---

## Phase 17: Comprehensive Testing (Spec §17)

### Unit Tests (JUnit 5 + Mockito / Vitest + React Testing Library)
- [ ] Backend: Services, validators, mappers, utility classes
- [ ] Frontend: Hooks, utils, pure components, state machines

### Integration Tests (Testcontainers PostgreSQL + Spring @SpringBootTest)
- [ ] Repository tests with real DB
- [ ] Controller tests with MockMvc
- [ ] Security filter chain tests
- [ ] Audit log verification

### E2E Tests (Playwright)
Critical workflows:
- [ ] **POS Sale**: Scan → Cart → Split payment → Complete → Receipt print → Stock decrement (FEFO) → Loyalty earn → GL post
- [ ] **Purchase Cycle**: PO → Send → GRN (batch/expiry) → Invoice match → Payment → Stock increment → GL accrual → AP post
- [ ] **Stock Adjustment**: Reason → Batch select → Qty → Approve → Stock move → Audit entry → Valuation update
- [ ] **Payroll Run**: Period create → Draft from salaries → Edit → Approve → Pay (bank file) → Payslip → GL post → Statutory file
- [ ] **GST Filing**: Period close → GSTR-1 generate → Validate → Download JSON → Portal upload simulation
- [ ] **Bank Reconciliation**: Import → Auto-match → Manual match → Adjustment → Reconcile → GL post
- [ ] **Expiry Workflow**: Dashboard alert → Auto-discount tag → Sale at discount → Write-off remaining → Donation receipt
- [ ] **Session Security**: Login → Idle timeout → Force logout → Concurrent limit → Revoke → Audit trail

### Performance/Load
- [ ] k6 scripts: 200 concurrent POS users, 50 concurrent dashboard users
- [ ] p95 < 300ms for read, < 500ms for write
- [ ] DB connection pool tuning (HikariCP)

### Accessibility
- [ ] axe-core in CI, WCAG 2.1 AA

---

## Phase 18: Deployment Readiness (Spec §18)

### Backend (Spring Boot 3.2+, Java 21)
- [ ] **Dockerfile**: Multi-stage, distroless/base, non-root, health endpoint (/actuator/health)
- [ ] **JVM Tuning**: `-XX:MaxRAMPercentage=75`, `-XX:+UseZGC`, `-XX:+ZGenerational`
- [ ] **Actuator**: Health, metrics, prometheus, info
- [ ] **Config**: All via env vars / Spring Cloud Config, no secrets in image
- [ ] **Graceful Shutdown**: `server.shutdown=graceful`, `spring.lifecycle.timeout-per-shutdown-phase=30s`

### Frontend (Vite + React 19)
- [ ] **Build**: `vite build --mode production`, code-split, gzip/brotli, CSP headers
- [ ] **Dockerfile**: Nginx static serve, SPA fallback, security headers, compression
- [ ] **Env Injection**: `VITE_API_BASE_URL`, `VITE_FIREBASE_CONFIG` at build time

### Infrastructure
- [ ] **Neon PostgreSQL**: Production branch, connection pooling (PgBouncer), read replicas for reports
- [ ] **Redis**: Session cache, rate limiting, notification pub/sub
- [ ] **Firebase**: Auth, Functions (optional for notifications), Hosting (optional for frontend)
- [ ] **CI/CD**: GitHub Actions → Docker → Deploy (Railway/Render/Fly.io/K8s)
- [ ] **Secrets**: 1Password/HashiCorp Vault/GitHub Environments
- [ ] **Monitoring**: Grafana + Prometheus + Loki, alerts (PagerDuty/Slack)
- [ ] **Backups**: Neon point-in-time recovery + daily logical dump to GCS/S3
- [ ] **Runbooks**: Incident response, rollback, capacity scaling, cert rotation

### Documentation
- [ ] **API Docs**: Swagger UI at `/swagger-ui.html`, OpenAPI 3.1 spec
- [ ] **Architecture**: C4 diagrams (context, container, component)
- [ ] **Data Dictionary**: ERD, table/column descriptions, enum values
- [ ] **Operations**: Runbooks, troubleshooting, FAQ
- [ ] **User Guides**: POS cashier, Inventory manager, Accountant, Admin

---

## Implementation Priority Order

### Wave 1 (Foundation - Weeks 1-2)
1. Design System (Phase 2.1) - **blocks all UI work**
2. Database Migrations Setup (Phase 16) - **blocks all backend schema**
3. Missing Backend Modules: Expense, Finance, POS, Purchase, Attendance/Payroll (Phase 15)
4. Dashboard Redesign (Phase 2.2)

### Wave 2 (Core Features - Weeks 3-5)
5. POS System (Phase 3)
6. Advanced Inventory (Phase 5)
7. Purchase/Supplier (Phase 6)
8. Customer/Loyalty enhancements (Phase 7)

### Wave 3 (Advanced - Weeks 6-8)
9. Staff Attendance/Shifts/Payroll (Phase 8)
10. Reports & Analytics 26 types (Phase 11)
11. Premium Features (Phase 14)

### Wave 4 (Data & Polish - Weeks 9-10)
12. Demo Data Generation (Phase 12)
13. Comprehensive Testing (Phase 17)
14. Deployment Readiness (Phase 18)

---

## Current Blockers
1. ❌ No database migration system (Flyway/Liquibase)
2. ❌ 6 major backend modules completely missing
3. ❌ Design system not created
4. ❌ Demo data generation scripts needed
5. ❌ Testing infrastructure not set up

---

## Notes
- **Single-store architecture**: All data scoped to `shop_settings` singleton (id=1)
- **Currency**: INR only, India locale, Asia/Kolkata timezone
- **No DROP COLUMN**: Additive migrations only to preserve existing data
- **spring.jpa.hibernate.ddl-auto=validate** in production
- **JdbcTemplate** used heavily in RetailOperationsService for complex SQL
- **@Profile("legacy-compat")** on Loyalty/Returns/Catalog - consider removing
- **~100 products ready** in catalog - need to seed
- Both servers currently running: backend :8080, frontend :5173