# Zibonbaba.com — Multi-Vendor E-Commerce & SaaS ERP Platform

**Zibonbaba.com** is a full-stack multi-vendor marketplace, SaaS ERP/POS, reseller, and courier delivery platform built with **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Prisma ORM**, **PostgreSQL (Supabase)**, and **Tailwind CSS** (Light Glassmorphism design system).

---

## Architecture Overview

- **Primary Full-Stack Application (`frontend/`)**: Next.js 15 App Router serving both the responsive customer/role web portals and REST API routes (`/api/*`), backed directly by PostgreSQL via Prisma ORM.
- **Standalone Legacy Backend (`backend/`)**: Optional Express.js + WebSocket server (`backend/src/server.ts`) preserved for standalone microservice deployments.
- **Database (`frontend/prisma/schema.prisma`)**: PostgreSQL schema covering users, profiles, addresses, RBAC roles & permissions, multi-vendor stores, products, variants, warehouses, branches, inventory, orders, payments, 8-category financial ledger entries, resellers, delivery hubs/riders, support tickets, notifications, platform settings, CMS configuration, and audit logs.
- **Unified Admin Control Center (`/admin`)**: Single consolidated management interface for all platform roles and operations. Legacy `/superadmin*` routes redirect server-side (`307`) to `/admin`.

---

## Platform Subsystems

1. **Storefront & Customer Portal** (`/`, `/product`, `/cart`, `/checkout`, `/tracking`, `/account`, `/dashboard`): Responsive multi-vendor catalog, verified reviews, real DB coupon validation, order tracking, wishlist, addresses, wallet, and support tickets.
2. **Unified Admin Control Center** (`/admin`, `/admin/users/[id]`, `/admin/finance`, `/admin/hierarchy`, `/admin/delivery-network`, `/admin/identity`, `/admin/system-health`):
   - Period-filtered Platform Overview (Today / Weekly / Monthly / Yearly / Custom)
   - Centralized All-Role User Management & Dedicated User Details Page
   - Granular RBAC (13 active platform roles, 48 permissions, custom role CRUD, role audit logs)
   - Seller & Store KYC Approvals, Product Moderation, Categories & Brands
   - Order Lifecycle & Refunds (server-side state-transition validation)
   - Delivery Network, Resellers, Payments & Withdrawals, 8-Category Financial Ledger
   - Marketing (Banners, Campaigns, Coupons), Website CMS & Static Pages, Support & Tickets Desk
   - CSV / Excel / Print Reports, Platform Settings, Security Center & Audit Logs
   - Cross-entity Global Search (`Ctrl+K`)
3. **Seller Portal & SaaS ERP / POS** (`/seller`, `/erp`, `/erp/pos`): Storefront catalog, order fulfillment, warehouse & branch stock management, CRM, expenses, and POS cashier terminal.
4. **Reseller Portal** (`/reseller`, `/member`): Margin catalog, referral attribution, commission tracking, and withdrawal requests.
5. **Delivery & Logistics Portal** (`/delivery`, `/staff/*`): Rider duty status, assigned deliveries, COD tracking, earnings, and operational staff views.

---

## Repository Structure

```text
.
├── frontend/                   # Primary Next.js 15 full-stack application
│   ├── prisma/
│   │   ├── schema.prisma       # PostgreSQL Prisma schema
│   │   ├── migrations/         # SQL migration history
│   │   ├── backups/            # Local gitignored DB snapshots
│   │   └── seed.ts             # Guarded dev seed (requires ALLOW_DESTRUCTIVE_DEMO_SEED=true)
│   ├── scripts/                # Operational migration & verification scripts
│   ├── src/
│   │   ├── app/                # App Router pages & REST API route handlers
│   │   ├── components/         # Shared UI, marketplace & Admin Control Center modules
│   │   ├── hooks/              # Client hooks (sync, responsive detection)
│   │   ├── lib/                # Auth, RBAC, Prisma client, commission & order transition services
│   │   ├── store/              # Zustand client state
│   │   └── utils/              # Role routing & EN/BN localization
│   ├── next.config.ts          # Security headers, strict TypeScript build, image config
│   └── package.json
├── backend/                    # Optional standalone Express microservice
├── docs/                       # Product specifications, schema & API notes
├── docker-compose.yml          # Local multi-container setup
└── package.json                # Root workspace runner
```

---

## Environment Configuration

Copy `.env.example` to `frontend/.env.local` (never commit `.env*` or `mcp_config.json` to Git).

Required variables:
- `DATABASE_URL` — Pooled PostgreSQL connection string
- `DIRECT_URL` — Direct PostgreSQL connection string for Prisma migrations
- `JWT_SECRET` — Cryptographically strong secret for signing/verifying JWT sessions (required in production)
- `NEXT_PUBLIC_BASE_URL` — Public site URL (e.g., `https://zibonbaba.com`)
- Optional payment/SMTP/SMS gateway credentials configured strictly via server environment variables

---

## Installation & Local Development

```bash
# Install dependencies
cd frontend
npm install

# Generate Prisma Client
npx prisma generate

# Type-check & start dev server
npx tsc --noEmit
npm run dev
```

For production builds:

```bash
cd frontend
npm run build
npm run start
```

---

## Authentication & Authorization (RBAC)

- **Authentication**: Password hashing via `bcryptjs`, JWT tokens verified against active database `Session` records and live `User.status` (suspended/blocked users are rejected immediately server-side).
- **Authorization**: Server-side `requireAdminRole`, `requireAdminPermission`, `requireSeller`, `requireReseller`, and `requireDeliveryMan` guards in `frontend/src/lib/auth.ts`.
- **Role Governance**:
  - 13 active system roles (`ADMIN`, `MANAGER`, `ACCOUNTANT`, `CUSTOMER_SUPPORT`, `MARKETING`, `WAREHOUSE_MANAGER`, `INVENTORY_MANAGER`, `DELIVERY_MANAGER`, `VENDOR_ADMIN`, `VENDOR_STAFF`, `RESELLER`, `DELIVERY_MAN`, `CUSTOMER`) plus admin-created custom roles.
  - 48 granular permissions enforced against `Role.isActive` and `RolePermission` records.
  - Protections prevent privilege escalation, self-deletion, deactivating `ADMIN`, or removing the last active administrator.
- **Official Customer Care**: Centrally configured in `frontend/src/lib/constants/customerCare.ts` (`01834424723`).

---

## Database Migrations, Seeding & Backup Safety

- **Seed Safeguard**: `frontend/prisma/seed.ts` and `backend/prisma/seed-master.ts` refuse to execute unless `ALLOW_DESTRUCTIVE_DEMO_SEED=true` is explicitly set, protecting production databases from accidental truncation or demo data injection.
- **Backups**: Store pre-migration JSON/SQL backups in `frontend/prisma/backups/` (gitignored) before executing schema or data migrations.
- **Audit Trail**: Administrative actions (role/permission changes, suspensions, seller approvals, settings/CMS updates, data cleanups) are recorded in `AuditLog`.

---

## Testing & Verification

```bash
# TypeScript verification
cd frontend && npx tsc --noEmit
cd backend && npx tsc --noEmit

# ESLint check
cd frontend && npm run lint

# Production build check
cd frontend && npm run build
```

---

## Deployment

- **Vercel Production**: Connected to GitHub (`main` branch) with root directory `frontend`. Every verified push to `main` builds (`prisma generate && next build`) and deploys automatically to `https://zibonbaba.vercel.app` and aliased custom domains.
- **Security Headers**: HSTS, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` are configured in `frontend/next.config.ts`.
