# 19 — Database Migration & Rollback Guide

## Migration Files (Strictly Additive & Idempotent)
1. `frontend/prisma/migrations/20261220000000_enterprise_upgrade/migration.sql` — 18 enterprise tables (**already applied & verified live in Supabase `ikocqacatdvhrameqeox`**).
2. `frontend/prisma/migrations/20261220010000_financial_foundation/migration.sql` — 4 Prompt 03 tables (`Review` drift alignment, `Payment`, `PaymentRefund`, `DeliveryStatusHistory`). **Not yet applied to live Supabase** (requires approval).

## Safe Deployment Procedure
1. **Back up the database** (Supabase Dashboard → Database → Backups or `pg_dump`).
2. Reinstall frontend dependencies: `cd frontend && npm install`.
3. Validate schema locally: `npx prisma validate && npx prisma generate`.
4. Apply migration in staging first: `npx prisma migrate deploy`.
5. Run automated tests:
   - `node scripts/test_enterprise_upgrade.mjs`
   - `node scripts/test_database_foundation.mjs`
6. Verify zero drift against live tables (`Review`, `Payment`, `PaymentRefund`, `DeliveryStatusHistory`).

## Rollback Procedure (If Ever Needed)
Because both migrations are strictly additive (`CREATE TABLE IF NOT EXISTS`), rolling back before production writes simply drops **only the newly created empty tables** in reverse FK order (`DeliveryStatusHistory`, `PaymentRefund`, `Payment`). **Never** drop `Review` or any of the 49 original tables.
