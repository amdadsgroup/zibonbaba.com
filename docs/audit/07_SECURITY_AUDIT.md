# 07 — Security Audit Report

> **Note:** No secret values, tokens, passwords, or `.env` contents are printed in this report.

## Summary of Verified Findings

| ID | Severity | Area | File / Evidence | Finding & Impact | Remediation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| SEC-01 | **CRITICAL** | Source Control Credentials | `.git/config` | Local `origin` remote URL contains an embedded GitHub Personal Access Token (now expired/invalid). | Rotate/revoke token in GitHub Settings; reset remote URL to clean HTTPS + Git Credential Manager or SSH. |
| SEC-02 | **CRITICAL** | Secrets Shared in Chat | Conversation history | A Supabase access token was provided in chat to run the additive migration. | **Immediately revoke/rotate** the token in Supabase Account Settings → Access Tokens. |
| SEC-03 | **HIGH** | Hardcoded JWT Fallback | `frontend/src/lib/auth.ts`, `api/auth/register/route.ts` | Falls back to a literal string `JWT_SECRET` when `process.env.JWT_SECRET` is unset. Any environment missing the var allows token forgery. | Throw startup/runtime error in production if `JWT_SECRET` is missing; remove literal fallback. |
| SEC-04 | **HIGH** | Hardcoded Dev Encryption Fallback | `frontend/src/lib/services/encryptionService.ts` | Falls back to `JWT_SECRET` or a literal string if `IDENTITY_ENCRYPTION_KEY` is missing. | Require a dedicated 32-byte `IDENTITY_ENCRYPTION_KEY` in production. |
| SEC-05 | **HIGH** | Middleware Role Enforcement | `frontend/src/middleware.ts` | Reads **unsigned** `zibonbaba_role` / `zibonbaba_user` cookies for routing (API routes correctly verify signed JWTs), AND restricts `/admin` strictly to `ADMIN`/`SUPER_ADMIN`, blocking `FINANCE_ADMIN`, `OPERATIONS_MANAGER`, `ACCOUNTANT`, `DELIVERY_MANAGER`, etc. | Verify JWT signature (using Edge-compatible `jose`) in middleware and align allowed roles with `ADMIN_ROLES`. |
| SEC-06 | **HIGH** | Delivery OTP Bypass Risk | `frontend/src/lib/services/orderTransitionService.ts` | `if (order.deliveryAssignment?.deliveryOtp && otp)` skips OTP validation if the caller omits `otp`. | Change to **require** `otp` whenever `deliveryOtp` is configured on the assignment. |
| SEC-07 | **HIGH** | Build Error Suppression | `frontend/next.config.ts` | `eslint: { ignoreDuringBuilds: true }` and `typescript: { ignoreBuildErrors: true }` can ship broken auth/financial code silently. | Reinstall `node_modules`, resolve errors, and set both flags to `false`. |
| SEC-08 | **MEDIUM** | Payment Sandbox Defaults | `frontend/src/lib/services/paymentService.ts` | Uses fallback sandbox store credentials; no dedicated `Payment` webhook signature verification table yet. | Require real merchant credentials when `PAYMENT_SANDBOX === 'false'` and verify gateway callback signatures server-side. |
| SEC-09 | **MEDIUM** | Rate Limiting Scope | `frontend/src/lib/rateLimit.ts` | In-memory limiter resets across serverless cold starts. | Add distributed store (Upstash Redis) for `/api/auth/*`, `/api/orders`, `/api/payments/*`, `/api/ocr/*`. |
| SEC-10 | **MEDIUM** | Withdrawal Concurrency | `frontend/src/app/api/admin/withdrawals/route.ts` | Verify conditional atomic update (`where: { id, status: { not: 'REJECTED' } }`) inside `$transaction` to prevent double refunds. | Enforce atomic state transition before wallet refund/payout. |
| SEC-11 | **LOW** | Password Complexity | `api/auth/register/route.ts` | Minimum length is 6 characters with no MFA requirement for admin accounts. | Increase min length to 8+, enforce strong rules and MFA for `SUPER_ADMIN` / `FINANCE_ADMIN`. |
| SEC-12 | **INFO** | NID / OCR Privacy Controls | `api/ocr/extract`, `api/admin/identity` | Correctly enforces explicit consent, AES-256-GCM encryption, masked display (`****6789`), non-official-verification status, and `IdentityAccessLog` audit trail. | Pair with private Supabase Storage bucket and retention deletion cron. |

## Cross-Tenant & Data Isolation Check
- **Vendor isolation:** `requireSeller()` resolves store strictly by `ownerId` (or active `StaffMember`), preventing cross-vendor access in `/api/seller/*`.
- **Delivery isolation:** `requireDeliveryMan()` scopes tasks to authenticated rider.
- **Reseller isolation:** `requireReseller()` scopes catalog/orders to authenticated reseller.
- **Identity access:** `/api/admin/identity` restricts access to `SUPER_ADMIN` / `ADMIN` and writes an `IdentityAccessLog` entry for every listing and review decision.
