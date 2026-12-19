# Zibonbaba.com — Project Folder Structure

This document describes the organized monorepo structure of **Zibonbaba.com**.

```text
zibonbaba.com/
├── README.md                       # Repository overview & quick start
├── package.json                    # Root workspace scripts
├── docker-compose.yml              # Local container orchestration
├── .env.example                    # Environment variable template (no secrets)
├── .gitignore                      # Git ignore rules
├── frontend/                       # Primary Next.js App Router + Prisma + API application (Vercel Root)
│   ├── prisma/
│   │   ├── schema.prisma           # 70 PostgreSQL models (Supabase)
│   │   └── migrations/             # Versioned SQL migrations
│   ├── public/                     # Static brand assets, icons, PWA manifest
│   ├── scripts/
│   │   ├── tests/                  # 10 active automated verification suites (*.mjs)
│   │   └── legacy/                 # Historical one-off utility scripts (*.js)
│   └── src/
│       ├── app/
│       │   ├── api/                # REST API routes (auth, admin, seller, reseller, delivery, member, products, orders, etc.)
│       │   ├── admin/              # Admin Control Center & Enterprise Consoles (hierarchy, finance, delivery-network, identity)
│       │   ├── seller/             # 10-tab Seller Dashboard, KYC, Staff & Auth
│       │   ├── reseller/           # 11-tab Reseller Dashboard & Auth
│       │   ├── delivery/           # Mobile-first Deliveryman Dashboard, Profile & Auth
│       │   ├── staff/              # Operational Staff Dashboards (delivery manager, accountant, manager, support, warehouse)
│       │   ├── member/             # Sales Hierarchy Member & Supervisor Dashboard
│       │   ├── dashboard/          # Customer Dashboard (/account redirects here)
│       │   ├── customer/auth/      # Canonical Unified Customer Login & Registration
│       │   ├── store/[id]/         # Public Seller Storefronts
│       │   ├── categories/         # Category & Subcategory browsing (/category/[slug])
│       │   ├── brands/             # Official Brands directory
│       │   ├── offers/             # Active Promotional Offers
│       │   ├── shops/              # Verified Shops directory
│       │   ├── product/[id]/       # Product Details & Catalog (/product)
│       │   ├── erp/                # ERP & POS modules
│       │   └── superadmin/         # Super Admin Governance Portal
│       ├── components/
│       │   ├── ui/glass.tsx        # Unified Light Mode Glassmorphism Design System primitives
│       │   ├── admin/              # Admin Layout, TopNav, Sidebar & Modules
│       │   ├── seller/             # Modular Seller Dashboard views
│       │   ├── reseller/           # Modular Reseller Dashboard views
│       │   ├── delivery/           # Modular Delivery Manager views
│       │   └── ...                 # Shared marketplace Navbar, Footer, MobileHeader, ProductCard
│       ├── lib/
│       │   ├── auth.ts             # JWT & Role-Based Access Control guards
│       │   ├── prisma.ts           # Prisma Client singleton
│       │   ├── constants/          # Centralized roles & official Customer Care config (01834424723)
│       │   └── services/           # Commission engine, AES-256-GCM encryption, order state machine
│       ├── store/useStore.ts       # Client Zustand store
│       ├── utils/roleRoutes.ts     # Role-to-dashboard route resolver
│       └── middleware.ts           # Edge RBAC route protection
├── backend/                        # Legacy/auxiliary backend services
└── docs/
    ├── 01_prd.md .. 15_enterprise_upgrade_report.md
    ├── MASTER_ARCHITECTURE.md
    ├── audit/                      # 20 architecture, database, security & financial audit reports
    ├── guides/                     # Deployment & operations guides (DEPLOYMENT_GUIDE.md)
    ├── proposals/                  # Client & team project proposals (PDF / DOCX)
    ├── prompts/                    # Historical specification prompts
    └── archive/                    # Legacy reference text files
```
