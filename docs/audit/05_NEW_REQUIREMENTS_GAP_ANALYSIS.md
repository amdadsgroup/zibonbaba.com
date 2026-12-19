# 05 — New Requirements Gap Analysis

## A. Global Hierarchy System
- **Already Exists (in `2ce4c23` & Supabase):** `HierarchyPosition`, `HierarchyCommissionHistory`, `HierarchyMember` (self-referential arbitrary depth), `HierarchyTransferLog`, `CommissionPolicy`, `HierarchyCommissionRecord`, `/api/admin/hierarchy/positions`, `/api/admin/hierarchy/members`, `/api/admin/commissions/policy`, `/admin/hierarchy` UI.
- **Missing / Needs Modification:**
  - Interactive visual tree diagram view on `/admin/hierarchy`.
  - Scheduled rate-change background job (to apply `scheduledRate` at `scheduledEffectiveAt`).
  - Automatic enrollment/promotion workflow & member-facing downline report dashboard.
  - Push `2ce4c23` to Vercel.

## B. Vendor-Wise Individual Commission
- **Already Exists:** Independent `Store.commissionRate` column, `/api/admin/sellers/[id]` PATCH writes `VendorCommissionHistory`, `/api/seller/commissions` returns isolated vendor report & ledger entries.
- **Missing / Needs Modification:**
  - Replace mock data in `components/admin/modules/commission-module.tsx` with live API data.
  - Add Vendor Portal UI tab displaying commission rate history, pending vs paid settlements, and CSV export.
  - Align commission base (`subTotal` vs `total`) in legacy `orderTransitionService.ts`.

## C. Referral Code & Reseller System
- **Already Exists:** Unique `User.referralCode` generated on signup (`ZB` + 6 chars), `Referral` model, loyalty bonus on registration, `ResellerProfile`/`Product`/`Customer`/`Order`, `/api/referrals/validate`, `ReferralAttribution` table.
- **Missing / Needs Modification:**
  - Enforce `CommissionPolicy.referralCodeRequired` during `/api/auth/register`.
  - Create `ReferralAttribution` automatically on order placement (`api/orders/route.ts`).
  - Link referred users to referrer's `HierarchyMember` tree where applicable.
  - Add fraud-flagging rules (self-referral, same IP/device bursts).
  - Add shareable referral link & referral analytics card inside Customer & Reseller dashboards.

## D. Pathao-Style Multi-Vendor Delivery Network
- **Already Exists:** `DeliveryHub`, `DeliveryProfile`, `DeliveryAssignment`, hub bulk-assign & receive APIs, `/delivery` rider portal, plus new `DeliveryArea`, `DeliveryCompensationPolicy`, `DeliveryPickupTask`, `CodReconciliation`, `/api/admin/delivery-network/areas`, `/api/admin/delivery-network/pickups`, `/admin/delivery-network`.
- **Missing / Needs Modification:**
  - Auto-generate `DeliveryPickupTask` per vendor store on order placement.
  - Add UI creation/editing forms for `DeliveryArea`, `DeliveryCompensationPolicy`, and `CodReconciliation` on `/admin/delivery-network`.
  - Add delivery states `PICKUP_FAILED`, `CUSTOMER_UNAVAILABLE`, `RESCHEDULED`, `RETURNED_TO_VENDOR` to `orderStateMachine.ts`.
  - Strictly enforce delivery OTP verification when `deliveryOtp` is set.
  - Add delivery manager & area manager scoped dashboards and earnings reports.

## E. NID / ID Card OCR Registration
- **Already Exists:** `IdentityDocument`, `OcrExtractionRecord`, `IdentityAccessLog`, `encryptionService.ts` (AES-256-GCM + masking), `/api/ocr/extract`, `/api/ocr/confirm`, `/api/admin/identity`, `/admin/identity`.
- **Missing / Needs Modification:**
  - Optional camera/file upload OCR widget on `/register` with explicit consent checkbox and non-official-verification disclaimer.
  - Private Supabase Storage bucket integration (with signed short-lived URLs, never public URLs).
  - Integration with an authorized OCR engine (only once configured).
  - Automated retention cleanup job honoring `retentionExpiresAt`.
  - Update `Permissions-Policy` in `next.config.ts` from `camera=()` to `camera=(self)` if in-browser camera capture is enabled.

## F. ERP & Marketplace
- **Already Exists:** `/erp`, `/erp/pos`, `/api/erp/*` (branches, warehouses, inventory, transfer, CRM, expenses), `Supplier`, `Employee`, `Coupon`.
- **Missing / Needs Modification:**
  - Re-enable ERP/Inventory sidebar navigation in `admin-sidebar.tsx` (currently locked as "Phase 2 Preview").
  - Add `Brand`, `PurchaseOrder`, `PurchaseOrderItem`, and `StockTransferLog` models.
  - Add barcode generation/scanning API and supplier PO receiving workflow.
  - Add Accounting P&L export reports.
