# Zibonbaba.com — Enterprise Upgrade Audit, Architecture & Delivery Report

**Date:** 2026-12-20  
**Repository Mode:** Existing Full-Stack Next.js 15 App Router + Prisma 5.22 + PostgreSQL (Supabase) + Optional Express/WS Backend

---

## 1. Existing Project Audit Summary

### Restored Baseline
- **Critical Finding:** 275 tracked files in `frontend/` (`prisma/`, `public/`, `scripts/`, `src/`) were missing (unstaged deletions) in the working directory. All 275 files were safely restored from `HEAD` (`7050d1f`) via `git restore frontend/`.

### A. Already Implemented & Working (Preserved)
- Full-stack Next.js 15 + React 19 + TailwindCSS 3.4 + Zustand 5 + Prisma 5.22 architecture.
- 40+ existing PostgreSQL models covering Users, RBAC, Stores, Products, Variants, Warehouses, Branches, Inventory, Orders, OrderItems, Reseller ecosystem, Delivery ecosystem (`DeliveryProfile`, `DeliveryAssignment`, `DeliveryHub`), `WithdrawalRequest`, `OrderStatusHistory`, `OutboxEvent`, `WalletTransaction`, `LoyaltyTransaction`, `Referral`, ERP/CRM/HRM tables, Coupons, Notifications, Support Tickets, and Verification Requests.
- Centralized JWT + cookie authentication (`src/lib/auth.ts`) with DB suspension checks.
- Centralized `orderTransitionService.ts` with atomic Prisma transactions, optimistic concurrency (`version`), status history logging, notifications, and real-time broadcasts.
- Independent `Store.commissionRate` column per vendor.
- Customer storefront, Mobile PWA navigation, Reseller portal, Delivery rider portal, ERP/POS, Admin (22 modules), and Superadmin consoles.

### B. Upgraded in This Implementation
- **Persistent Platform Settings:** Replaced in-memory `platformSettings` in `src/app/api/admin/settings/route.ts` with PostgreSQL-backed `PlatformSetting` model (keeping defaults when unseeded).
- **Vendor Commission History:** Updated `src/app/api/admin/sellers/[id]/route.ts` to write immutable `VendorCommissionHistory` entries whenever a vendor's individual commission rate changes.
- **Role Taxonomy:** Extended `src/lib/constants/roles.ts` with `FINANCE_ADMIN`, `OPERATIONS_MANAGER`, `SUPPORT_AGENT`, `AREA_MANAGER`, `DELIVERY_STAFF`, `MP`, `SUPERVISOR`, `HIGHER_SUPERVISOR` while preserving all 14 existing role values.
- **Order Ledger Hooks:** Wired idempotent `recordOrderFinancialLedgers()` (on `DELIVERED`) and `reverseOrderFinancialLedgers()` (on `CANCELLED` / `RETURNED` / `REFUNDED`) into `src/lib/services/orderTransitionService.ts`.

### C. Newly Developed Modules
1. **Additive Database Schema & Versioned Migration**
   - `frontend/prisma/schema.prisma` (+396 lines, 18 strictly additive models)
   - `frontend/prisma/migrations/20261220000000_enterprise_upgrade/migration.sql` (idempotent `CREATE TABLE IF NOT EXISTS`, zero `DROP TABLE` / `DELETE FROM` statements)
2. **Core Financial & Security Services**
   - `frontend/src/lib/services/commissionEngine.ts` (integer-paisa decimal-safe math, policy preview calculator, dynamic-depth upline resolution, 8-category immutable ledger writer & reversal engine)
   - `frontend/src/lib/services/encryptionService.ts` (AES-256-GCM encryption/decryption & ID masking)
3. **New REST API Endpoints**
   - `GET/POST/PATCH /api/admin/hierarchy/positions` — Global position-based commission management & rate history
   - `GET/POST/PATCH /api/admin/hierarchy/members` — Hierarchy enrollment, listing & audited transfers
   - `GET/POST /api/admin/commissions/policy` — Policy configuration & pure simulation preview
   - `GET/POST /api/admin/finance/ledger` — 8-category immutable ledger summary & manual adjustment
   - `GET /api/referrals/validate` — Rate-limited referral code validation with privacy masking
   - `GET /api/seller/commissions` — Vendor-isolated commission & net earnings report
   - `GET/POST /api/admin/delivery-network/areas` — Configurable delivery areas, area managers & compensation policies
   - `GET/PATCH /api/admin/delivery-network/pickups` — Multi-vendor pickup tasks & COD reconciliation
   - `POST /api/ocr/extract` — Consent-gated NID/ID card OCR submission (encrypted ID number, masked output, `UNVERIFIED_OCR` status)
   - `POST /api/ocr/confirm` — User review & explicit confirmation
   - `GET/PATCH /api/admin/identity` — Admin identity review queue with mandatory `IdentityAccessLog` audit logging
4. **New Admin Console Pages (Zibonbaba Brand Palette `#FFC107` / `#FFB800` / `#FFFFFF` / `#1F2937` / `#F8F9FA`)**
   - `/admin/hierarchy`
   - `/admin/finance`
   - `/admin/delivery-network`
   - `/admin/identity`
5. **Automated Verification Script**
   - `frontend/scripts/test_enterprise_upgrade.mjs` (passed 100%: 8 money math checks, 3 AES-256-GCM encryption/masking checks, 22 required files verified, 18 additive SQL tables verified).

---

## 2. Security Audit Findings & Items Requiring Attention

| Severity | Finding | Status / Recommendation |
| :--- | :--- | :--- |
| **High** | `frontend/src/lib/auth.ts` and `register/route.ts` contain a hardcoded fallback `JWT_SECRET` string for dev convenience. | **Action Required:** Remove fallback in production and set strong `JWT_SECRET` + `IDENTITY_ENCRYPTION_KEY` in Vercel/hosting env vars. |
| **High** | `frontend/next.config.ts` sets `typescript: { ignoreBuildErrors: true }` and `eslint: { ignoreDuringBuilds: true }`. | **Action Required:** Reinstall `node_modules`, fix pre-existing TS/ESLint warnings, and disable ignore flags before production launch. |
| **Medium** | `orderTransitionService.ts` only checks delivery OTP when `otp` is supplied (`if (deliveryOtp && otp)`). | **Action Required:** Enforce OTP presence when `order.deliveryAssignment.deliveryOtp` is set. |
| **Info** | `CommissionPolicy.liveSettlementEnabled` defaults to `false`. | **Intentional Safety Control:** Remains disabled until Super Admin explicitly approves `hierarchyDeductedFrom` (`PLATFORM_MARGIN` vs `VENDOR_SHARE`). |
| **Info** | OCR extraction is NOT official government NID verification. | **Enforced:** Status is strictly `UNVERIFIED_OCR` → `PENDING_REVIEW` → `MANUAL_VERIFIED`. |

---

## 3. Environment Limitation & Deployment Steps

- **`frontend/node_modules` incomplete:** `prisma/build/index.js` and `next/dist/bin/next` are not present in the local `node_modules` directory, so `prisma validate`, `prisma generate`, and `next build` could not be executed in this turn.
- **Next steps to deploy:**
  1. Run `npm install` inside `frontend/`.
  2. Set `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, and `IDENTITY_ENCRYPTION_KEY` in environment settings.
  3. Create a safe database backup before applying migrations.
  4. Run `npx prisma migrate deploy` and `npx prisma generate`.
  5. Run `npm run build` and verify `/admin/hierarchy`, `/admin/finance`, `/admin/delivery-network`, and `/admin/identity`.
  6. Approve the Commission Calculation Policy in `/admin/hierarchy` before enabling `liveSettlementEnabled`.
