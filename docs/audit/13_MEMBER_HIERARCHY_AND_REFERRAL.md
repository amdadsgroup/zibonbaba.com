# 13 — Member Hierarchy & Referral Foundation

## Implemented Models & APIs
- `HierarchyPosition` — Configurable position catalog (no hardcoded levels; `code`, `name`, `levelOrder`, `globalCommissionRate`, `isActive`, `isEligibleForCommission`, `scheduledRate`, `scheduledEffectiveAt`).
- `HierarchyMember` — Links `User` to `HierarchyPosition` and optional parent `HierarchyMember` with unique `memberCode` (`ZBHM#####`).
- `HierarchyTransferLog` — Immutable audit record of every authorized upline/position change (`authorizedById`, mandatory `reason`).
- `Referral` & `ReferralAttribution` — Tracks registration referrals and order-level immutable attribution with fraud flagging (`isFlaggedFraud`).
- **Cycle Prevention:** `wouldCreateHierarchyCycle()` in `frontend/src/lib/services/commissionEngine.ts` blocks direct (`A -> A`) and indirect (`A -> B -> C -> A`) circular relationships during `PATCH /api/admin/hierarchy/members`.
- **Referral Validation API:** `GET /api/referrals/validate?code=...` validates codes with rate limiting and masks referrer display names.

## Pending Business Decisions
- Whether referral codes are mandatory on registration (`CommissionPolicy.referralCodeRequired = false` by default).
- First-touch vs last-touch order attribution policy.
- Automated recruitment-fraud heuristics (no recruitment-only commission is implemented).
