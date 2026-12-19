# 11 — Database Architecture (`Zibonbaba.com`)

**Database:** PostgreSQL 17 (Supabase `ikocqacatdvhrameqeox`)  
**ORM:** Prisma 5.22 (`frontend/prisma/schema.prisma`)  
**Total Models in Schema:** 71 (49 original + 18 enterprise migration `20261220000000` + 4 Prompt 03 foundation `20261220010000`)

## Domains Covered (Implemented)
- **Users, Auth & RBAC:** `User`, `Session`, `Device`, `LoginHistory`, `PasswordResetToken`, `Role`, `Permission`, `RolePermission`, `UserRole`, `StaffMember`, `Profile`, `Address`, `VerificationRequest`
- **Marketplace & Catalog:** `Store`, `Category`, `Product`, `ProductVariant`, `Wishlist`, `Review` *(drift aligned to live DB)*
- **Orders, Payments & Refunds:** `Order`, `OrderItem`, `OrderStatusHistory`, `Payment`, `PaymentRefund`
- **Member & Referral Hierarchy:** `HierarchyPosition`, `HierarchyCommissionHistory`, `HierarchyMember`, `HierarchyTransferLog`, `CommissionPolicy`, `HierarchyCommissionRecord`, `Referral`, `ReferralAttribution`
- **Vendor Commission:** `Store.commissionRate`, `VendorCommissionHistory`
- **8-Category Financial Ledger & Settlements:** `FinancialLedgerEntry`, `SettlementBatch`, `WalletTransaction`, `LoyaltyTransaction`, `WithdrawalRequest`
- **Multi-Vendor Delivery Network:** `DeliveryHub`, `DeliveryProfile`, `DeliveryAssignment`, `DeliveryStatusHistory`, `DeliveryArea`, `DeliveryCompensationPolicy`, `DeliveryPickupTask`, `CodReconciliation`
- **Reseller Ecosystem:** `ResellerProfile`, `ResellerProduct`, `ResellerCustomer`, `ResellerOrder`
- **NID OCR & Privacy:** `IdentityDocument`, `OcrExtractionRecord`, `IdentityAccessLog`
- **ERP, Ops & Governance:** `Warehouse`, `Branch`, `Inventory`, `Supplier`, `Expense`, `CRMClient`, `CRMNote`, `Employee`, `Coupon`, `Notification`, `NotificationPreference`, `NotificationRule`, `SupportTicket`, `TicketMessage`, `AuditLog`, `OutboxEvent`, `PlatformSetting`

## Planned / Future (Not Yet Created)
- `Brand`, `PurchaseOrder`, `PurchaseOrderItem`, `StockTransferLog`
- Phased replacement of legacy `Float` money columns with `Decimal(14,2)` after full production backup & approval.
