# 15 — Vendor-Wise Individual Commission System

## Implemented Foundation
- **Independent Rate:** Each vendor `Store` maintains its own `commissionRate` column. Updating Vendor A via `PATCH /api/admin/sellers/[id]` never affects Vendor B or any other store.
- **Rate History:** Every change to `Store.commissionRate` writes an immutable `VendorCommissionHistory` row (`storeId`, `previousRate`, `newRate`, `effectiveAt`, `reason`, `changedById`).
- **Separate Ledger Category:** Vendor commissions post to `VENDOR_COMMISSION`, vendor net payables to `VENDOR_EARNINGS`, and reversals to `REFUND_ADJUSTMENT` — strictly separated from `HIERARCHY_COMMISSION`.
- **Vendor Isolation API:** `GET /api/seller/commissions` uses `requireSeller()` so each vendor only accesses their own store's gross sales, commission rate, history, deductions, and ledger entries.

## Remaining Improvements (Planned)
- Replace mock data inside `components/admin/modules/commission-module.tsx` with live API data.
- Add "Commissions & Settlements" tab inside `/seller`.
- Align legacy `orderTransitionService.ts` seller payout base from `order.total` to the approved calculation base (`subTotal` excluding shipping/tax).
