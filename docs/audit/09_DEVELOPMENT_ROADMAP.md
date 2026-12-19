# 09 — Prioritized Development Roadmap

## Phase 0 — Immediate Security, Sync & Stabilization (`P0` — Do First)
- **Objective:** Unblock deployment, secure secrets, align Prisma schema with live Supabase, and restore build checks.
- **Tasks:**
  1. Rotate expired GitHub token in `.git/config` and push commit `2ce4c23` to trigger Vercel deploy.
  2. Rotate Supabase access token shared in chat.
  3. Run `npm install` in `frontend/`; fix missing `prisma`/`next` binaries.
  4. Introspect live Supabase `Review` table and add `model Review` to `frontend/prisma/schema.prisma`.
  5. Remove hardcoded `JWT_SECRET` and `IDENTITY_ENCRYPTION_KEY` fallbacks; set strong env vars in Vercel.
  6. Fix `middleware.ts` to verify signed JWTs and permit all authorized admin sub-roles.
  7. Fix stray `'use strict';` in `settings-module.tsx` and wire it directly to `/api/admin/settings`.
  8. Enforce delivery OTP check in `orderTransitionService.ts` whenever `deliveryOtp` is set.
- **Acceptance Criteria:** `npx prisma validate`, `tsc --noEmit`, and `next build` pass cleanly with ignore flags disabled.

## Phase 1 — Core Financial & Commission Completion (`P0` — Depends on Phase 0 + Business Approvals)
- **Objective:** Make all financial calculations deterministic, reconciled, and auditable.
- **Tasks:**
  1. Add additive `Payment` and `PaymentRefund` models + nullable `@unique` `Order.idempotencyKey`.
  2. Replace hardcoded tax/shipping in `orders/route.ts` with `PlatformSetting` + `DeliveryArea` charges.
  3. Fix legacy `orderTransitionService.ts` commission base (`subTotal` vs `total`) and add wallet reversal on `REFUNDED`/`RETURNED`.
  4. Replace mock data in `commission-module.tsx` with real DB queries/APIs.
  5. Build `SettlementBatch` creation/approval/payout APIs and UI on `/admin/finance`.
  6. Atomic withdrawal approval/refund guard in `api/admin/withdrawals/route.ts`.
  7. **Gate:** Keep `CommissionPolicy.liveSettlementEnabled = false` until approvals in `10_BUSINESS_RULES_REQUIRING_APPROVAL.md` are signed off.
- **Acceptance Criteria:** Zero duplicate credits under concurrent requests; partial refund & cancellation reversals balance to 0.00.

## Phase 2 — Hierarchy, Referral & Vendor Self-Service (`P1` — Independent after Phase 0)
- **Tasks:**
  1. Enforce `referralCodeRequired` flag during `/api/auth/register`.
  2. Auto-record `ReferralAttribution` on order placement + fraud checks (self-referral, duplicate bursts).
  3. Build interactive visual tree on `/admin/hierarchy` and scheduled rate-change cron.
  4. Add Vendor Commission History & Statements tab in `/seller` (wired to `/api/seller/commissions`).
  5. Add Customer/Reseller referral analytics dashboard with shareable link.

## Phase 3 — Pathao-Style Multi-Vendor Delivery Network (`P1` — Independent after Phase 0)
- **Tasks:**
  1. Auto-create `DeliveryPickupTask` per store inside `orders/route.ts`.
  2. Add CRUD forms for `DeliveryArea`, `DeliveryCompensationPolicy`, and `CodReconciliation` on `/admin/delivery-network`.
  3. Extend `orderStateMachine.ts` with `PICKUP_FAILED`, `CUSTOMER_UNAVAILABLE`, `RESCHEDULED`, `RETURNED_TO_VENDOR`.
  4. Add Area Manager & Delivery Manager scoped dashboards and COD reconciliation reports.

## Phase 4 — NID OCR, ERP Completion & Scale (`P2`)
- **Tasks:**
  1. Private Supabase Storage bucket + signed URLs for `IdentityDocument`.
  2. Optional camera/upload OCR widget on `/register` with consent + disclaimer.
  3. Re-enable ERP/Warehouse links in `admin-sidebar.tsx` for authorized roles; add `Brand` and `PurchaseOrder` tables.
  4. Migrate remaining Express-only endpoints into Next.js App Router and retire dual-backend ambiguity.
  5. Add Upstash Redis rate limiting, `OutboxEvent` cron worker, and CI E2E test suite.

## Phase 5 — AI Automation & International Expansion (`P3` — Future)
- **Tasks:**
  1. Multi-currency & Stripe/PayPal live integrations once merchant accounts are approved.
  2. AI forecasting/recommendations/fraud alerts (advisory only; never auto-approving payouts or identity).
  3. Lighthouse 95+ optimization & native mobile packaging if required.
