# 03 — Database Architecture Audit

**Database Engine:** PostgreSQL 17 (Supabase, project `ikocqacatdvhrameqeox`, region `ap-northeast-2`)  
**ORM:** Prisma 5.22 (`frontend/prisma/schema.prisma`)  
**Verified Live Public Tables:** **67 tables** (49 pre-existing + 18 additive enterprise tables applied cleanly on 2026-12-20)

---

## 1. Existing Table Inventory (Live Supabase Verified)

### Pre-Existing Core Tables (49)
- **Auth & RBAC:** `User`, `Session`, `Device`, `LoginHistory`, `PasswordResetToken`, `Role`, `Permission`, `RolePermission`, `UserRole`, `StaffMember`, `Profile`, `Address`, `VerificationRequest`
- **Marketplace & Catalog:** `Store`, `Category`, `Product`, `ProductVariant`, `Wishlist`, `Review` *(drift: missing from `schema.prisma`)*
- **Orders & ERP:** `Order`, `OrderItem`, `OrderStatusHistory`, `Warehouse`, `Branch`, `Inventory`, `Supplier`, `Expense`, `CRMClient`, `CRMNote`, `Employee`, `Coupon`
- **Reseller:** `ResellerProfile`, `ResellerProduct`, `ResellerCustomer`, `ResellerOrder`
- **Delivery:** `DeliveryHub`, `DeliveryProfile`, `DeliveryAssignment`
- **Finance & Comms:** `WalletTransaction`, `LoyaltyTransaction`, `WithdrawalRequest`, `Referral`, `Notification`, `NotificationPreference`, `NotificationRule`, `SupportTicket`, `TicketMessage`, `AuditLog`, `OutboxEvent`

### Newly Added Enterprise Tables (18 — Live in Supabase, Zero Drops/Deletes)
- **Settings:** `PlatformSetting`
- **Hierarchy & Global Commission:** `HierarchyPosition`, `HierarchyCommissionHistory`, `HierarchyMember`, `HierarchyTransferLog`, `CommissionPolicy`, `HierarchyCommissionRecord`
- **Vendor Commission & Attribution:** `VendorCommissionHistory`, `ReferralAttribution`
- **8-Category Financial Ledger:** `FinancialLedgerEntry`, `SettlementBatch`
- **Pathao-Style Delivery:** `DeliveryArea`, `DeliveryCompensationPolicy`, `DeliveryPickupTask`, `CodReconciliation`
- **NID / ID OCR & Audit:** `IdentityDocument`, `OcrExtractionRecord`, `IdentityAccessLog`

---

## 2. Verified Database Issues & Risks

| Risk | Severity | Detail | Recommended Fix |
| :--- | :--- | :--- | :--- |
| Schema drift on `Review` | High | `Review` exists in live Supabase but is absent from `frontend/prisma/schema.prisma`. Running `prisma migrate dev` could attempt to drop it if unaligned. | Add `model Review` matching live DB columns before running any Prisma-generated migration. |
| Floating-point money columns on legacy tables | High | `User.walletBalance`, `Order.subTotal/tax/discount/total`, `OrderItem.price`, `Store.commissionRate`, `WalletTransaction.amount/balance`, `WithdrawalRequest.amount` all use `Float` (double precision). New enterprise tables properly use `Decimal(14,2)` and `Decimal(8,4)`. | Do **not** alter live `Float` columns destructively; keep all new ledger calculations in integer paisa (`commissionEngine.ts`) and plan a phased additive column migration only after full backup. |
| Missing dedicated `Payment` model | High | Payment gateway attempts, webhook payloads, verification statuses, and refund references have no dedicated table. | Add additive `Payment` + `PaymentRefund` models with unique `gatewayTransactionId` and `idempotencyKey`. |
| Missing `Brand` & `PurchaseOrder` models | Medium | Admin UI includes a `brand-module.tsx`, and ERP requires supplier purchase orders, but neither table exists yet. | Add `Brand` and `PurchaseOrder` / `PurchaseOrderItem` tables. |
| `OutboxEvent` has no active worker | Medium | Table exists for transactional outbox pattern, but no background cron/worker drains `processed = false` rows. | Add scheduled worker or Supabase Edge Function to process `OutboxEvent`. |
| Dual Prisma schemas | Medium | `backend/prisma/schema.prisma` (SQLite/legacy) diverges from `frontend/prisma/schema.prisma` (PostgreSQL). | Consolidate on `frontend/prisma/schema.prisma` as single source of truth. |
| Missing explicit `Order.idempotencyKey` | Medium | `orders/route.ts` relies on a 15-second timestamp window instead of a unique DB constraint. | Add nullable `@unique` `idempotencyKey` on `Order`. |

---

## 3. Foreign Key & Constraint Highlights
- All 18 new enterprise tables use explicit UUID primary keys, foreign keys, unique constraints (`idempotencyKey`, `transactionId`, `memberCode`, `code`, `batchCode`, `(orderId, storeId)` on `DeliveryPickupTask`), and B-tree indexes on query hot paths.
- `HierarchyMember.parentId` is self-referential (`HierarchyTree`) allowing **arbitrary hierarchy depth** without hardcoding level counts.
- `FinancialLedgerEntry.reversalOfId` enables immutable offsetting entries with zero destructive deletes.
