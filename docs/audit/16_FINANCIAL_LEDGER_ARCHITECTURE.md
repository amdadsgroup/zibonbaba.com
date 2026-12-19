# 16 — Financial Ledger Architecture

## 8 Separate Ledger Categories (`FinancialLedgerEntry.ledgerCategory`)
1. `PLATFORM_REVENUE`
2. `VENDOR_COMMISSION`
3. `VENDOR_EARNINGS`
4. `HIERARCHY_COMMISSION`
5. `RESELLER_EARNINGS`
6. `DELIVERY_EARNINGS`
7. `REFUND_ADJUSTMENT`
8. `PAYOUT_SETTLEMENT`

## Integrity Guarantees (Implemented)
- **Decimal-Safe Math:** `roundMoney()` and `calculatePercent()` in `frontend/src/lib/services/commissionEngine.ts` use integer paisa (`×100`) and basis points (`×10,000`) to avoid IEEE-754 drift.
- **Database Types:** All new monetary tables (`FinancialLedgerEntry`, `SettlementBatch`, `HierarchyCommissionRecord`, `Payment`, `PaymentRefund`, `CodReconciliation`) use `@db.Decimal(14, 2)` and rates use `@db.Decimal(8, 4)`.
- **Idempotency:** Unique `idempotencyKey` and `transactionId` constraints prevent duplicate commission or payment posting.
- **Immutability & Reversals:** `reverseOrderFinancialLedgers()` never deletes finalized entries; it creates offsetting `REFUND_ADJUSTMENT` entries linked via `reversalOfId`.
- **Settlement Batch API:** `GET/POST/PATCH /api/admin/finance/settlements` enforces `SUPER_ADMIN` / `FINANCE_ADMIN` RBAC, state transitions (`DRAFT` → `PENDING_APPROVAL` → `APPROVED` → `PAID` / `REJECTED`), atomic batch linkage, and `liveSettlementEnabled` kill-switch for `HIERARCHY`.

## Known Legacy Limitation
- Legacy `User.walletBalance` and `WalletTransaction` still use `Float` and are not yet automatically reversed on `REFUNDED` / `RETURNED` transitions.
