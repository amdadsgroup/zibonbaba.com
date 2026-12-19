# 17 — Delivery Database Architecture

## Existing & Extended Models (Implemented)
- `DeliveryHub` — District/regional hub centers, capacity, coverage areas, assigned manager.
- `DeliveryProfile` — Rider vehicle, license, availability (`ONLINE`/`OFFLINE`/`BUSY`), earnings, cash-in-hand.
- `DeliveryAssignment` — Order-to-rider assignment, OTP, proof photo/notes, COD amount/collection flag.
- `DeliveryStatusHistory` *(new in Prompt 03)* — Immutable transition log with `previousStatus`, `newStatus`, actor, reason, and optional lat/lng.
- `DeliveryArea` — Configurable division/district/upazila/zone, `deliveryCharge`, `codChargeRate`, assigned `areaManagerId`.
- `DeliveryCompensationPolicy` — Role-scoped (`DELIVERY_AGENT` / `DELIVERY_MANAGER` / `AREA_MANAGER`), `PER_DELIVERY` / `PERCENTAGE` / `HYBRID`, defaults to **`isActive = false`** until admin approves rates.
- `DeliveryPickupTask` — Unique `(orderId, storeId)` multi-vendor pickup coordination per order.
- `CodReconciliation` — Expected vs collected cash handoff tracking (`PENDING` → `HANDED_OVER` → `RECONCILED` / `DISCREPANCY`).

## Pending Implementation
- Auto-creation of `DeliveryPickupTask` inside `orders/route.ts`.
- Strict OTP enforcement inside `orderTransitionService.ts` when `deliveryOtp` is set.
- Additional courier failure/reschedule states in `orderStateMachine.ts`.
