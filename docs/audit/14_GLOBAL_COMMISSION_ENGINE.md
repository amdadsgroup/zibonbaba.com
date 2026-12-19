# 14 — Global Position-Based Commission Engine

## Core Rule (Implemented)
Every active member holding a `HierarchyPosition` uses that position's **single globally configured rate** (`globalCommissionRate @db.Decimal(8,4)`). There are **no** per-member commission overrides.

## Historical Preservation
- Changing a position's global rate via `PATCH /api/admin/hierarchy/positions` writes an immutable `HierarchyCommissionHistory` row (`previousRate`, `newRate`, `reason`, `changedById`).
- Each `HierarchyCommissionRecord` snapshots `appliedRate`, `baseAmount`, `calculationBasis`, and `commissionAmount` at order calculation time, so future rate changes never retroactively alter historical records.

## Unresolved Policy Guard
- `CommissionPolicy.liveSettlementEnabled` defaults to **`false`**.
- `CommissionPolicy.hierarchyDeductedFrom` defaults to **`PENDING_APPROVAL`**.
- `POST /api/admin/commissions/policy` blocks enabling `liveSettlementEnabled` while `hierarchyDeductedFrom === 'PENDING_APPROVAL'`.
- `POST /api/admin/finance/settlements` blocks creating `HIERARCHY` payout batches while `liveSettlementEnabled === false`.
- **Zero recruitment-only rewards:** commissions only generate from genuine qualifying orders.
