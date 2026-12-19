# 04 — Financial System Audit

**Status:** CRITICAL — Live hierarchy commission settlement is intentionally **DISABLED** (`CommissionPolicy.liveSettlementEnabled = false`) pending business rule approval.

---

## 1. Current Financial Calculation Locations (Verified)

| Calculation | Current Location | Storage Type | Risk |
| :--- | :--- | :--- | :--- |
| Order subtotal, tax (hardcoded `5%`), shipping (hardcoded `৳60`) | Server (`frontend/src/app/api/orders/route.ts`) | `Float` on `Order` | Ignores `PlatformSetting` & `DeliveryArea` charges; no coupon discount deduction applied at order creation. |
| Seller net payout on `DELIVERED` | Server (`frontend/src/lib/services/orderTransitionService.ts`) | `Float` on `User.walletBalance` & `WalletTransaction` | Deducts `platformCut = order.total * commissionRate / 100` (includes tax & shipping in base!) and deducts `resellerProfit` from seller share. **Not decimal-safe.** |
| Reseller profit credit on `DELIVERED` | Server (`orderTransitionService.ts`) | `Float` on `User.walletBalance` | Uses `ro.resellerProfit`; no reversal debit implemented if order is later `RETURNED` or `REFUNDED`! |
| Delivery fee credit on `DELIVERED` | Server (`orderTransitionService.ts`) | `Float` on `User.walletBalance` | Credits hardcoded fallback `120.0` if `deliveryFee` missing, regardless of delivery compensation policy. |
| Admin Commission Dashboard UI | Client (`components/admin/modules/commission-module.tsx`) | **Hardcoded mock constants** (`284500`, `28450`) | **BROKEN:** Does not read or write the database. |
| New 8-Category Ledger & Reversal Engine | Server (`lib/services/commissionEngine.ts`) | `Decimal(14,2)` & `Decimal(8,4)` in `FinancialLedgerEntry` | Uses integer-paisa rounding & unique `idempotencyKey`. Currently wrapped in safe try/catch in `orderTransitionService.ts`. |

---

## 2. Identified Financial Risks

1. **Double-Credit Risk on Repeated `DELIVERED` Calls:** `orderTransitionService.ts` checks state machine transitions (mitigating normal replays), **but** `WalletTransaction` has no unique `idempotencyKey` constraint. Concurrent requests with the same version could race if not strictly guarded by `updateMany` with `where: { id, version }`.
2. **Missing Reversal of `WalletTransaction` Balances:** While `reverseOrderFinancialLedgers()` properly creates immutable offsetting entries in `FinancialLedgerEntry`, the legacy `WalletTransaction` credits for seller/reseller/driver are **not** reversed when an order moves from `DELIVERED` to `RETURNED`/`REFUNDED`.
3. **Shipping & Tax Included in Commission Base:** In `orderTransitionService.ts` line 222, legacy seller payout calculates `order.total * commissionRate / 100` rather than `order.subTotal`. This overcharges vendors commission on shipping & VAT.
4. **No Dedicated `Payment` / `Refund` Record:** Gateway callbacks cannot be reconciled against a dedicated payment table; partial refunds are not yet supported.
5. **Withdrawal Double-Payout Race:** `api/admin/withdrawals/route.ts` should use an atomic conditional status transition inside `$transaction` to prevent two admins from approving/refunding the same withdrawal concurrently.
6. **Floating-Point Drift:** Legacy `Float` columns can accumulate rounding drift over thousands of orders.

---

## 3. Target 8-Category Independent Ledger Architecture

Implemented in `FinancialLedgerEntry` (live in Supabase):

1. `PLATFORM_REVENUE` — Net/gross platform commission revenue
2. `VENDOR_COMMISSION` — Individual per-vendor contract fee (`Store.commissionRate`)
3. `VENDOR_EARNINGS` — Net vendor payable earnings
4. `HIERARCHY_COMMISSION` — Global position-based multi-level commission (separate from vendor commission)
5. `RESELLER_EARNINGS` — Dropshipping/reseller profit margin
6. `DELIVERY_EARNINGS` — Delivery agent / manager / area manager compensation
7. `REFUND_ADJUSTMENT` — Immutable reversal & partial refund entries (`reversalOfId` linked)
8. `PAYOUT_SETTLEMENT` — Approved `SettlementBatch` disbursements

> **Mandatory Rule:** Live financial settlement stays disabled until the business decisions in `10_BUSINESS_RULES_REQUIRING_APPROVAL.md` are formally approved.
