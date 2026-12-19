# 10 — Business Rules Requiring Approval

> **MANDATORY:** Do **not** enable `CommissionPolicy.liveSettlementEnabled = true` in production until the platform owner formally approves these unresolved financial and operational rules.

| # | Decision Required | Options | Technical & Financial Impact | Current Safe Default |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Vendor vs Hierarchy Commission Interaction** | (a) Independent / (b) Sequential (`VENDOR_THEN_HIERARCHY`) | Determines whether hierarchy commission is funded from **platform margin** or deducted from **vendor share**. Directly impacts vendor net payout and platform profitability. | `PENDING_APPROVAL` (`liveSettlementEnabled = false`) |
| 2 | **Hierarchy Deduction Source** | `PLATFORM_MARGIN` vs `VENDOR_SHARE` | If `PLATFORM_MARGIN`, total hierarchy rates must never exceed the lowest vendor commission rate or platform loses money per order. | `PENDING_APPROVAL` |
| 3 | **Commission Calculation Base** | Product `subTotal` vs `subTotal + tax` vs `order.total` | Legacy `orderTransitionService.ts` currently uses `order.total` (including shipping & VAT). `commissionEngine.ts` defaults to `ITEM_SUBTOTAL`. | `ITEM_SUBTOTAL` |
| 4 | **Treatment of Discounts & Coupons** | Before discount vs After discount | Pre-discount inflates commission cost on promotional flash sales; post-discount reduces member earnings on discounted orders. | Unresolved (no coupon deduction yet in `orders/route.ts`) |
| 5 | **Treatment of Shipping Charges** | Exclude shipping vs Include shipping | Shipping is usually a courier pass-through cost; including it overcharges vendors and overpays hierarchy members. | Excluded in `commissionEngine.ts` |
| 6 | **Partial Refunds** | Proportional reversal vs Full reversal | Requires item-level reversal calculation in `FinancialLedgerEntry` and `HierarchyCommissionRecord`. | Not yet enabled |
| 7 | **Cancelled Orders** | Reverse immediately vs Reverse only if not yet settled | If a payout batch was already `PAID`, reversal must generate a debit recovery entry against future earnings. | Reversal entries created as `REFUND_ADJUSTMENT` |
| 8 | **Commission Eligibility Timing** | On `DELIVERED` vs After return window (e.g., 7 days post-delivery) | Paying immediately on delivery creates clawback exposure when customers return items. | Triggered at `DELIVERED` as `PENDING` |
| 9 | **Referral Attribution Policy** | First-touch (registration link) vs Last-touch (order code) vs Hybrid | Controls which member earns hierarchy commission when a customer uses multiple referral links over time. | `REGISTRATION_LINK` schema default |
| 10 | **Mandatory Referral Code** | Optional vs Mandatory on registration | Making it mandatory blocks organic signups without a referrer; optional allows direct marketplace traffic. | `referralCodeRequired = false` |
| 11 | **Delivery Compensation Rates** | Per-delivery fixed fee vs % of order vs Hybrid (per role & area) | Determines driver, delivery manager, and area manager earnings separately from hierarchy commissions. | All `DeliveryCompensationPolicy.isActive = false` |
| 12 | **Settlement & Payout Schedule** | Daily / Weekly / Bi-weekly / Monthly + Minimum payout (৳) | Affects cash flow, reconciliation workload, and `SettlementBatch` cadence. (`settings-module.tsx` shows `WEEKLY` / `৳1000`.) | Manual approval required |
| 13 | **NID / Identity Data Retention Policy** | 1 year / 3 years / Account lifetime + Legal basis | Determines automated purge cron for encrypted `IdentityDocument` records and storage compliance. | 1 year (`retentionExpiresAt`) |
| 14 | **Hierarchy Reassignment / Transfer Policy** | Prospective only vs Retroactive + Who can approve | Determines whether past commissions remain with old upline and restricts transfers to `SUPER_ADMIN` with mandatory audit reason. | `SUPER_ADMIN` only, mandatory reason, prospective only |
