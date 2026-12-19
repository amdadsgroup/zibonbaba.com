# 08 — UI/UX & Brand Consistency Audit

**Brand Palette Verified:** Primary Yellow `#FFC107`, Accent Yellow `#FFB800`, White `#FFFFFF`, Dark Gray `#1F2937`, Light Gray `#F8F9FA`, Success `#22C55E`, Warning `#F59E0B`, Error `#EF4444`.

## Verified UI/UX Issues by Area

| Area | Files | Issues Identified | Priority |
| :--- | :--- | :--- | :--- |
| Admin Commission Module | `components/admin/modules/commission-module.tsx` | **Mock numbers & fake save button:** displays hardcoded GMV/revenue (`284500`, `28450`) and `handleSaveRates` never calls a backend API. | **P0** |
| Admin Settings Module | `components/admin/modules/settings-module.tsx` | Stray `'use strict';` line above `'use client';`; `onSaveSettings` is optional; inconsistent default values vs backend API. | **P0** |
| Admin Sidebar | `components/admin/admin-sidebar.tsx` | ERP/POS and Warehouse/Inventory are shown as disabled "Phase 2" items even though `/erp` and `/erp/pos` already exist. Enterprise Console links (`2ce4c23`) are wired locally but not yet pushed to Vercel. | **P1** |
| Admin New Consoles | `app/admin/hierarchy`, `finance`, `delivery-network`, `identity` | Clean Tailwind layout using exact Zibonbaba palette; **missing** interactive tree visualization on `/admin/hierarchy`, creation forms on `/admin/delivery-network`, CSV export buttons, and pagination. | **P1** |
| Customer Registration | `app/register/page.tsx`, `app/customer/register/page.tsx` | Needs live referral code validation badge (calling `/api/referrals/validate`) and optional NID/ID OCR upload/review step with explicit consent checkbox. | **P1** |
| Vendor Dashboard | `app/seller/page.tsx` | Needs dedicated "Commissions & Settlements" tab wired to `/api/seller/commissions` showing rate history, deductions, and net earnings. | **P1** |
| Duplicate Portal Pages | `app/vendor/page.tsx` vs `app/seller/page.tsx`, `app/dashboard/page.tsx` vs `app/account/page.tsx` | Potential duplicate entry points confusing users; consolidate via clean redirects or shared layouts. | **P2** |
| Live Site Verification | `https://zibonbaba.vercel.app/` | Visual inspection pending: Chrome DevTools remote debugging was unavailable during this audit. | **P1** |

## Prioritized UI/UX Improvement Plan
1. **P0:** Replace fake data and non-functional save button in `commission-module.tsx`; fix `settings-module.tsx` directive & connect directly to `/api/admin/settings`.
2. **P1:** Push `2ce4c23` to Vercel and run live desktop + mobile visual QA across homepage, checkout, `/admin`, `/admin/hierarchy`, `/admin/finance`, `/admin/delivery-network`, `/admin/identity`.
3. **P1:** Add inline forms & pagination to `/admin/delivery-network` and interactive hierarchy tree visualization to `/admin/hierarchy`.
4. **P1:** Wire `/api/referrals/validate` into registration and add Vendor Commission History tab in `/seller`.
5. **P2:** Add optional consent-gated NID OCR camera/upload card on `/register` and run Lighthouse 95+ mobile optimization pass.
