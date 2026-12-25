import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DIRECT_URL || process.env.DATABASE_URL
    }
  }
});

const GRANULAR_PERMISSIONS = [
  { key: 'view:dashboard', label: 'View Admin Dashboard', group: 'Dashboard' },
  { key: 'view:roles', label: 'View Roles & Permissions', group: 'Roles' },
  { key: 'manage:roles', label: 'Manage Roles & RBAC', group: 'Roles' },
  { key: 'view:customers', label: 'View Customers', group: 'Customers' },
  { key: 'manage:customers', label: 'Manage Customers', group: 'Customers' },
  { key: 'view:resellers', label: 'View Resellers', group: 'Resellers' },
  { key: 'approve:resellers', label: 'Approve Resellers', group: 'Resellers' },
  { key: 'manage:resellers', label: 'Manage Resellers', group: 'Resellers' },
  { key: 'view:delivery', label: 'View Delivery Personnel', group: 'Delivery' },
  { key: 'approve:delivery', label: 'Approve Delivery Personnel', group: 'Delivery' },
  { key: 'approve:products', label: 'Approve Products', group: 'Products' },
  { key: 'view:payments', label: 'View Payments', group: 'Payments' },
  { key: 'manage:payments', label: 'Manage Payments & Payouts', group: 'Payments' },
  { key: 'manage:commissions', label: 'Manage Commission Policies', group: 'Commissions' },
  { key: 'manage:hierarchy', label: 'Manage Hierarchy & Global Rates', group: 'Commissions' },
  { key: 'manage:settlements', label: 'Manage Settlement Batches', group: 'Finance' },
  { key: 'manage:homepage', label: 'Manage Homepage & Banners', group: 'Homepage' },
  { key: 'manage:cms', label: 'Manage CMS & Content', group: 'CMS' },
  { key: 'view:analytics', label: 'View Analytics & BI Reports', group: 'Analytics' },
  { key: 'manage:security', label: 'Manage Security & Sessions', group: 'Security' },
  { key: 'view:audit_logs', label: 'View Audit Logs', group: 'Security' }
];

const DEFAULT_ROLE_BINDINGS: Record<string, string[]> = {
  MANAGER: [
    'view:dashboard',
    'view:users',
    'view:customers',
    'view:vendors',
    'approve:vendors',
    'view:resellers',
    'view:delivery',
    'view:products',
    'edit:products',
    'approve:products',
    'view:orders',
    'manage:orders',
    'view:tickets',
    'manage:tickets',
    'view:reports',
    'view:analytics'
  ],
  ACCOUNTANT: [
    'view:dashboard',
    'view:finance',
    'view:payments',
    'view:reports',
    'view:analytics',
    'view:orders',
    'view:vendors'
  ],
  CUSTOMER_SUPPORT: [
    'view:dashboard',
    'view:users',
    'view:customers',
    'view:orders',
    'view:tickets',
    'manage:tickets'
  ],
  MARKETING: [
    'view:dashboard',
    'view:products',
    'manage:marketing',
    'manage:homepage',
    'manage:cms',
    'view:reports',
    'view:analytics'
  ],
  WAREHOUSE_MANAGER: [
    'view:dashboard',
    'view:inventory',
    'manage:inventory',
    'transfer:stock',
    'view:orders',
    'view:delivery',
    'manage:delivery'
  ],
  INVENTORY_MANAGER: [
    'view:dashboard',
    'view:products',
    'edit:products',
    'view:inventory',
    'manage:inventory',
    'transfer:stock'
  ],
  DELIVERY_MANAGER: [
    'view:dashboard',
    'view:orders',
    'manage:orders',
    'view:delivery',
    'approve:delivery',
    'manage:delivery'
  ]
};

async function main() {
  const backupPath =
    process.env.BACKUP_OUT ||
    path.resolve(process.cwd(), 'prisma/backups/pre-admin-control-center-backup.json');

  fs.mkdirSync(path.dirname(backupPath), { recursive: true });

  console.log('1. Creating recoverable database backup of all populated tables...');
  const [
    users,
    profiles,
    addresses,
    roles,
    permissions,
    rolePermissions,
    userRoles,
    categories,
    deliveryHubs,
    notificationPreferences,
    notificationRules,
    auditLogs,
    platformSettings
  ] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        walletBalance: true,
        loyaltyPoints: true,
        referralCode: true,
        createdAt: true,
        updatedAt: true
      }
    }),
    prisma.profile.findMany(),
    prisma.address.findMany(),
    prisma.$queryRawUnsafe(`SELECT * FROM "Role"`),
    prisma.permission.findMany(),
    prisma.rolePermission.findMany(),
    prisma.userRole.findMany(),
    prisma.category.findMany(),
    prisma.deliveryHub.findMany(),
    prisma.notificationPreference.findMany(),
    prisma.notificationRule.findMany(),
    prisma.auditLog.findMany(),
    prisma.platformSetting.findMany()
  ]);

  const backupPayload = {
    createdAt: new Date().toISOString(),
    counts: {
      users: users.length,
      profiles: profiles.length,
      addresses: addresses.length,
      roles: Array.isArray(roles) ? roles.length : 0,
      permissions: permissions.length,
      rolePermissions: rolePermissions.length,
      userRoles: userRoles.length,
      categories: categories.length,
      deliveryHubs: deliveryHubs.length,
      notificationPreferences: notificationPreferences.length,
      notificationRules: notificationRules.length,
      auditLogs: auditLogs.length,
      platformSettings: platformSettings.length
    },
    data: {
      users,
      profiles,
      addresses,
      roles,
      permissions,
      rolePermissions,
      userRoles,
      categories,
      deliveryHubs,
      notificationPreferences,
      notificationRules,
      auditLogs,
      platformSettings
    }
  };

  fs.writeFileSync(backupPath, JSON.stringify(backupPayload, null, 2), 'utf8');
  console.log(`   Backup saved to ${backupPath}`, backupPayload.counts);

  console.log('2. Applying strictly additive schema column Role.isActive...');
  await prisma.$executeRawUnsafe(
    `ALTER TABLE "Role" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;`
  );

  console.log('3. Upserting granular administrative permission catalog...');
  for (const perm of GRANULAR_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key: perm.key },
      update: { label: perm.label, group: perm.group },
      create: perm
    });
  }

  const allPermissions = await prisma.permission.findMany();
  const permByKey = new Map(allPermissions.map((p) => [p.key, p.id]));
  console.log(`   Total permissions in catalog: ${allPermissions.length}`);

  console.log('4. Consolidating all platform permissions into unified ADMIN role...');
  const adminRole = await prisma.role.upsert({
    where: { name: 'ADMIN' },
    update: {
      description: 'Unified Platform Administrator with full system governance'
    },
    create: {
      name: 'ADMIN',
      description: 'Unified Platform Administrator with full system governance',
      isSystem: true
    }
  });
  await prisma.$executeRawUnsafe(
    `UPDATE "Role" SET "isActive" = true WHERE "id" = $1`,
    adminRole.id
  );

  let grantedAdminCount = 0;
  for (const perm of allPermissions) {
    const existing = await prisma.rolePermission.findUnique({
      where: { roleId_permissionId: { roleId: adminRole.id, permissionId: perm.id } }
    });
    if (!existing) {
      await prisma.rolePermission.create({
        data: { roleId: adminRole.id, permissionId: perm.id }
      });
      grantedAdminCount++;
    }
  }
  console.log(`   Granted ${grantedAdminCount} new permissions to ADMIN role.`);

  console.log('5. Seeding least-privilege DB RolePermission bindings for operational admin sub-roles...');
  for (const [roleName, keys] of Object.entries(DEFAULT_ROLE_BINDINGS)) {
    const roleRow = await prisma.role.findUnique({ where: { name: roleName } });
    if (!roleRow) continue;
    const existingCount = await prisma.rolePermission.count({ where: { roleId: roleRow.id } });
    if (existingCount === 0) {
      for (const k of keys) {
        const permId = permByKey.get(k);
        if (!permId) continue;
        await prisma.rolePermission
          .create({ data: { roleId: roleRow.id, permissionId: permId } })
          .catch(() => {});
      }
      console.log(`   Bound ${keys.length} permissions to ${roleName}`);
    }
  }

  console.log('6. Migrating existing SUPER_ADMIN user accounts to unified ADMIN (preserving accounts & history)...');
  const legacySuperAdmins = await prisma.user.findMany({
    where: { role: { in: ['SUPER_ADMIN', 'super_admin', 'SUPERADMIN', 'superadmin'] } }
  });

  for (const u of legacySuperAdmins) {
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: u.id, roleId: adminRole.id } },
      update: {},
      create: { userId: u.id, roleId: adminRole.id }
    });
    await prisma.user.update({
      where: { id: u.id },
      data: { role: 'ADMIN' }
    });
    await prisma.auditLog.create({
      data: {
        userId: u.id,
        action: `ROLE_CONSOLIDATED: Migrated ${u.email} from SUPER_ADMIN to unified ADMIN role`,
        ipAddress: '127.0.0.1'
      }
    });
    console.log(`   Migrated user ${u.email} (${u.id}) -> ADMIN`);
  }

  console.log('7. Marking legacy SUPER_ADMIN Role row as inactive/deprecated (non-destructive)...');
  await prisma.$executeRawUnsafe(
    `UPDATE "Role" SET "isActive" = false, "description" = '[DEPRECATED - CONSOLIDATED INTO ADMIN] Legacy role preserved pending explicit deletion approval' WHERE "name" = 'SUPER_ADMIN'`
  );

  console.log('8. Validating post-migration state...');
  const [postUsers, adminRolePerms, totalRoles] = await Promise.all([
    prisma.user.findMany({ select: { id: true, email: true, role: true, status: true } }),
    prisma.rolePermission.count({ where: { roleId: adminRole.id } }),
    prisma.role.count()
  ]);
  console.log('   Post-migration users:', postUsers);
  console.log(`   ADMIN RolePermission count: ${adminRolePerms} / ${allPermissions.length}`);
  console.log(`   Total Role rows preserved: ${totalRoles}`);
  console.log('DONE: Non-destructive migration & backup complete.');
}

main()
  .catch((err) => {
    console.error('Migration error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
