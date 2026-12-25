-- Zibonbaba.com: Safe Non-Destructive Consolidation of SUPER_ADMIN into Unified ADMIN
-- Preserves all users, historical AuditLog entries, financial records, and foreign keys.
-- Does NOT delete any User or Role rows (destructive Role cleanup requires explicit approval).

-- 0. Add isActive column to Role (strictly additive)
ALTER TABLE "Role" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;

-- 1. Ensure complete granular administrative permission catalog exists
INSERT INTO "Permission" ("id", "key", "label", "group", "createdAt")
VALUES
  (gen_random_uuid()::text, 'view:dashboard', 'View Admin Dashboard', 'Dashboard', NOW()),
  (gen_random_uuid()::text, 'view:roles', 'View Roles & Permissions', 'Roles', NOW()),
  (gen_random_uuid()::text, 'manage:roles', 'Manage Roles & RBAC', 'Roles', NOW()),
  (gen_random_uuid()::text, 'view:customers', 'View Customers', 'Customers', NOW()),
  (gen_random_uuid()::text, 'manage:customers', 'Manage Customers', 'Customers', NOW()),
  (gen_random_uuid()::text, 'view:resellers', 'View Resellers', 'Resellers', NOW()),
  (gen_random_uuid()::text, 'approve:resellers', 'Approve Resellers', 'Resellers', NOW()),
  (gen_random_uuid()::text, 'manage:resellers', 'Manage Resellers', 'Resellers', NOW()),
  (gen_random_uuid()::text, 'view:delivery', 'View Delivery Personnel', 'Delivery', NOW()),
  (gen_random_uuid()::text, 'approve:delivery', 'Approve Delivery Personnel', 'Delivery', NOW()),
  (gen_random_uuid()::text, 'approve:products', 'Approve Products', 'Products', NOW()),
  (gen_random_uuid()::text, 'view:payments', 'View Payments', 'Payments', NOW()),
  (gen_random_uuid()::text, 'manage:payments', 'Manage Payments & Payouts', 'Payments', NOW()),
  (gen_random_uuid()::text, 'manage:commissions', 'Manage Commission Policies', 'Commissions', NOW()),
  (gen_random_uuid()::text, 'manage:hierarchy', 'Manage Hierarchy & Global Rates', 'Commissions', NOW()),
  (gen_random_uuid()::text, 'manage:settlements', 'Manage Settlement Batches', 'Finance', NOW()),
  (gen_random_uuid()::text, 'manage:homepage', 'Manage Homepage & Banners', 'Homepage', NOW()),
  (gen_random_uuid()::text, 'manage:cms', 'Manage CMS & Content', 'CMS', NOW()),
  (gen_random_uuid()::text, 'view:analytics', 'View Analytics & BI Reports', 'Analytics', NOW()),
  (gen_random_uuid()::text, 'manage:security', 'Manage Security & Sessions', 'Security', NOW()),
  (gen_random_uuid()::text, 'view:audit_logs', 'View Audit Logs', 'Security', NOW())
ON CONFLICT ("key") DO NOTHING;

-- 2. Ensure ADMIN system role exists and update its description to unified Platform Administrator
INSERT INTO "Role" ("id", "name", "description", "isSystem", "isActive", "createdAt")
VALUES (gen_random_uuid()::text, 'ADMIN', 'Unified Platform Administrator with full system governance', true, true, NOW())
ON CONFLICT ("name") DO UPDATE
SET "description" = 'Unified Platform Administrator with full system governance',
    "isActive" = true;

-- 3. Grant all permissions to ADMIN role
INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
SELECT
  gen_random_uuid()::text,
  admin_role."id",
  p."id"
FROM "Role" admin_role
CROSS JOIN "Permission" p
WHERE admin_role."name" = 'ADMIN'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- 4. Bind every existing SUPER_ADMIN user to the ADMIN Role in UserRole (preserving user accounts)
INSERT INTO "UserRole" ("id", "userId", "roleId", "grantedAt")
SELECT
  gen_random_uuid()::text,
  u."id",
  admin_role."id",
  NOW()
FROM "User" u
CROSS JOIN "Role" admin_role
WHERE UPPER(u."role") = 'SUPER_ADMIN'
  AND admin_role."name" = 'ADMIN'
ON CONFLICT ("userId", "roleId") DO NOTHING;

-- 5. Migrate existing SUPER_ADMIN user records to unified ADMIN role
UPDATE "User"
SET "role" = 'ADMIN',
    "updatedAt" = NOW()
WHERE UPPER("role") = 'SUPER_ADMIN';

-- 6. Mark legacy SUPER_ADMIN role as inactive/deprecated (non-destructive; manual approval required to delete)
UPDATE "Role"
SET "isActive" = false,
    "description" = '[DEPRECATED - CONSOLIDATED INTO ADMIN] Legacy role preserved for historical compatibility'
WHERE "name" = 'SUPER_ADMIN';
