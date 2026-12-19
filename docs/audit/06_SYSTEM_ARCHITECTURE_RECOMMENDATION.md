# 06 — System Architecture Recommendation

## 1. Actual Verified Technology Stack (from Codebase Inspection)

| Layer | Actual Verified Technology | Notes |
| :--- | :--- | :--- |
| Frontend Framework | **Next.js 15.0** (App Router) + **React 19 RC** | `frontend/package.json` |
| Language | **TypeScript 5.5** | Both `frontend/` and `backend/` |
| Styling | **TailwindCSS 3.4** + Lucide Icons + Recharts 3.9 | Zibonbaba yellow/white/dark-gray palette |
| State Management | **Zustand 5.0** | `frontend/src/store/useStore.ts` |
| Primary API Layer | **Next.js App Router Route Handlers** (`frontend/src/app/api/*`) | 90+ route handlers |
| Secondary / Legacy Backend | **Express 4.19 + `ws`** (`backend/src/server.ts`, 2,610 lines) | Optional; referenced only when `BACKEND_URL` env is set |
| Database | **PostgreSQL 17** on **Supabase** (`ikocqacatdvhrameqeox`) | 67 verified live tables |
| ORM | **Prisma 5.22** (`frontend/prisma/schema.prisma`) | `backend/` uses Prisma 5.15 with SQLite `dev.db` |
| Authentication | Custom **JWT (`jsonwebtoken`) + HttpOnly cookies** + optional Supabase Auth sync on signup | `frontend/src/lib/auth.ts` |
| Hosting | **Vercel** (`prj_ZpUJIQ3Xnv477mBNIIo9x2Saqpnh`) | Auto-deploys from `github.com/amdadsgroup/zibonbaba.com` `main` |
| Caching / Queues | **In-memory rate limiting** (`lib/rateLimit.ts`) + `OutboxEvent` table | No Redis or background worker deployed yet |
| File Storage | **Supabase Storage** (via `/api/upload`) | Needs dedicated private bucket for NID documents |
| Payment Gateways | **SSLCommerz, bKash, COD** (in `paymentService.ts`) | Nagad/Rocket/Stripe/PayPal planned/configurable |
| Monitoring | `/api/admin/system-health` + `AuditLog` | No external APM (e.g., Sentry) configured |

## 2. Conflicting Architectures Identified
1. **Dual Backend (`frontend/src/app/api/*` vs `backend/src/server.ts`):** `next.config.ts` conditionally proxies `/api/seller/*`, `/api/accounts/*`, `/api/roles/*`, `/api/permissions`, `/api/admin/*`, `/api/verification/*`, `/api/notifications/*`, and `/api/ai/*` to `BACKEND_URL` if set. This creates split business logic, two diverging Prisma schemas (PostgreSQL vs SQLite), and auth drift.
2. **In-memory Rate Limiting:** `lib/rateLimit.ts` does not share state across Vercel serverless instances.
3. **Auth Duplication:** Registration calls both `prisma.user.create` and best-effort `supabase.auth.signUp`, creating potential drift between Supabase Auth users and Prisma `User` rows.

## 3. Recommended Single Consistent Architecture (No Stack Migration)
- **Single Application Plane:** Keep **Next.js 15 App Router + Prisma 5.22 + Supabase PostgreSQL** as the sole canonical platform backend and frontend. Freeze new feature development in `backend/src/server.ts` and migrate any still-used Express endpoints (e.g., RBAC CRUD) into `frontend/src/app/api/`.
- **Single Source of Truth for Data:** `frontend/prisma/schema.prisma` (PostgreSQL). Introspect the live `Review` table so Prisma and Supabase match 100%.
- **Background Processing:** Drain `OutboxEvent`, scheduled hierarchy rate changes, and identity retention cleanup via **Supabase Cron / Edge Function** or Vercel Cron hitting authenticated internal endpoints.
- **Distributed Rate Limiting (P2):** Back critical auth/payment/OCR rate limits with Redis (e.g., Upstash) when traffic scales beyond single-instance tolerance.
- **Private Storage:** Use a separate **private** Supabase Storage bucket with short-lived signed URLs for all `IdentityDocument` files.
