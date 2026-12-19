# 01 — Existing Project Audit (`Zibonbaba.com`)

**Audit Date:** 2026-12-20  
**Repository:** `https://github.com/amdadsgroup/zibonbaba.com`  
**Local HEAD:** `2ce4c23` (built cleanly on top of `origin/main` `2310596`)  
**Live Supabase Project:** `ikocqacatdvhrameqeox` (PostgreSQL 17, 67 public tables verified: 49 original + 18 additive enterprise tables)  
**Live Vercel Deployment:** `https://zibonbaba.vercel.app/` (currently serving `2310596`; local commit `2ce4c23` not yet pushed)

> **Scope Note:** This audit records only **verified** facts inspected directly in source files, git history, and the live Supabase database. Any unresolved business rule or untested runtime flow is explicitly marked.

---

## 1. Repository Condition & Structure

| Area | Path | Verified Condition |
| :--- | :--- | :--- |
| Primary Full-Stack App | `frontend/` | Next.js 15 App Router, React 19 RC, TypeScript 5.5, TailwindCSS 3.4, Zustand 5, Prisma 5.22. **275 files were missing (unstaged deletions) at initial inspection and were restored from `HEAD` (`7050d1f`).** |
| Optional Standalone Backend | `backend/` | Express 4.19 + WebSocket (`ws`) server (`backend/src/server.ts`, 2,610 lines) with its own `prisma/schema.prisma` and `dev.db`. |
| Documentation | `docs/` | 14 original architecture/PRD markdown files + `MASTER_ARCHITECTURE.md` + `15_enterprise_upgrade_report.md` + this `docs/audit/` suite. |
| Local Dependencies | `frontend/node_modules/` | **Incomplete locally:** `prisma/build/index.js` and `next/dist/bin/next` are missing; `npm install` is required before local `prisma generate` or `next build`. |
| Git Remote | `.git/config` | **Security issue:** `origin` URL contains an expired embedded GitHub Personal Access Token (`git push` fails with auth error). Must be rotated and cleared. |

## 2. Verified Implementation Summary

### Already Implemented & Operational in Repo
- Multi-vendor storefront (`frontend/src/app/page.tsx`, `/product`, `/product/[id]`, `/store/[id]`, `/cart`, `/checkout`, `/tracking`, `/wishlist`).
- Authentication & session flows (`/api/auth/login`, `/register`, `/logout`, `/me`, `/forgot-password`, `/reset-password`) with `bcryptjs` hashing, JWT cookie/Bearer extraction, and DB suspension checks in `frontend/src/lib/auth.ts`.
- Modular Admin Control Plane pulled from `origin/main` (`frontend/src/components/admin/*`, 20 module components under `modules/`).
- Four dedicated Enterprise Admin consoles committed in `2ce4c23` (`/admin/hierarchy`, `/admin/finance`, `/admin/delivery-network`, `/admin/identity`) linked from `frontend/src/components/admin/admin-sidebar.tsx`.
- Order lifecycle state machine (`frontend/src/lib/services/orderStateMachine.ts`) and atomic transition service (`frontend/src/lib/services/orderTransitionService.ts`) with optimistic concurrency (`version`), history logging, and notifications.
- Reseller portal & APIs (`/reseller`, `/api/reseller/*`).
- Delivery rider portal, hub management & APIs (`/delivery`, `/api/delivery/*`, `/api/hubs/*`).
- ERP/POS routes and APIs (`/erp`, `/erp/pos`, `/api/erp/*`).
- Mobile-first PWA shell (`frontend/public/manifest.json`, `sw.js`, `apple-icon.png`, `frontend/src/components/mobile-*.tsx`).

### Critical Structural Findings
1. **Dual-backend split risk:** `frontend/next.config.ts` conditionally rewrites several `/api/*` paths to `BACKEND_URL` (`backend/src/server.ts`) when configured, while Next.js App Router also implements its own API routes.
2. **Schema drift (`Review` table):** Live Supabase contains a `Review` table that is **not** declared in `frontend/prisma/schema.prisma`.
3. **Mock/static data in `commission-module.tsx`:** The modular Admin `commission-module.tsx` pulled from `origin/main` displays hardcoded GMV/revenue figures (`284500` / `28450`) and `handleSaveRates()` does not call any backend API.
4. **Missing `Payment` table:** `paymentService.ts` does not persist payment gateway attempts/callbacks in a dedicated `Payment` table; it only mutates `Order.status` and appends `OrderStatusHistory`.
5. **Inconsistent defaults across files:** Tax, shipping, free-shipping threshold, and default commission rate differ between `orders/route.ts` (5% tax, ৳60 shipping), `settings-module.tsx` (8.5% commission, 5.0% VAT, ৳5,000 free shipping), and `api/admin/settings/route.ts` (10.0% commission, 7.5% VAT, ৳2,000 free shipping).
6. **Build safety disabled:** `frontend/next.config.ts` sets `eslint: { ignoreDuringBuilds: true }` and `typescript: { ignoreBuildErrors: true }`.
7. **Deployment gap:** Supabase has all 18 new enterprise tables, but Vercel (`https://zibonbaba.vercel.app/`) is still serving `2310596` until commit `2ce4c23` is pushed.

## 3. Verified vs Untested Statement
- **Verified by inspection / automated check:** File existence, Prisma schema, SQL migration idempotency, live Supabase table inventory (67 tables), integer-paisa math & AES-256-GCM unit tests (`frontend/scripts/test_enterprise_upgrade.mjs`).
- **Not yet runtime-tested in browser / full build:** `next build`, `prisma validate`, end-to-end authenticated checkout/commission settlement, and visual browser audit on `https://zibonbaba.vercel.app/` (Chrome DevTools remote debugging was unavailable).
