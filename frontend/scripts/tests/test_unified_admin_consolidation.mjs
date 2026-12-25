import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('Running Unified Admin Panel Consolidation & Security verification suite...');

// 1. Complete removal of separate Super Admin frontend dashboard & layout
assert(!fs.existsSync(path.join(root, 'src/components/superadmin-layout.tsx')), 'superadmin-layout.tsx must not exist');
if (fs.existsSync(path.join(root, 'src/app/superadmin'))) {
  for (const rel of [
    'src/app/superadmin/page.tsx',
    'src/app/superadmin/accounts/page.tsx',
    'src/app/superadmin/roles/page.tsx',
    'src/app/superadmin/security/page.tsx',
    'src/app/superadmin/reports/page.tsx',
    'src/app/superadmin/settings/page.tsx'
  ]) {
    if (fs.existsSync(path.join(root, rel))) {
      const content = read(rel);
      assert(content.includes("redirect('/admin") && !content.includes('SuperAdminLayout'), `${rel} must not render a separate Super Admin UI`);
    }
  }
}

// 2. Role routing & middleware unified to /admin
const roleRoutes = read('src/utils/roleRoutes.ts');
assert(!roleRoutes.includes("'/superadmin'"), 'roleRoutes.ts must not route to /superadmin');
assert(roleRoutes.includes("case 'ADMIN':") && roleRoutes.includes("return '/admin'"), 'roleRoutes.ts must map ADMIN to /admin');

const middleware = read('src/middleware.ts');
if (middleware.includes("pathname.startsWith('/superadmin')")) {
  assert(
    middleware.includes("NextResponse.redirect(new URL(dest, request.url))") ||
      middleware.includes("NextResponse.redirect(new URL('/admin'"),
    'middleware.ts must redirect legacy /superadmin routes strictly to /admin'
  );
}

const rolesConst = read('src/lib/constants/roles.ts');
assert(!rolesConst.includes("SUPER_ADMIN = 'SUPER_ADMIN'"), 'UserRole enum must not expose SUPER_ADMIN');
assert(rolesConst.includes('ROLE_DEFAULT_PERMISSIONS'), 'roles.ts must define least-privilege ROLE_DEFAULT_PERMISSIONS');

// 3. Backend RBAC & privilege escalation protections
const authLib = read('src/lib/auth.ts');
assert(authLib.includes('export async function requireAdminPermission'), 'auth.ts must export requireAdminPermission');
assert(authLib.includes('export async function getEffectivePermissions'), 'auth.ts must export getEffectivePermissions');

const usersApi = read('src/app/api/admin/users/route.ts');
assert(usersApi.includes("requestedRole === 'SUPER_ADMIN'"), 'POST /api/admin/users must reject retired SUPER_ADMIN role');
assert(usersApi.includes("requireAdminPermission(request, 'create:users'"), 'POST /api/admin/users must enforce create:users permission');

const userByIdApi = read('src/app/api/admin/users/[id]/route.ts');
assert(userByIdApi.includes('last remaining active Platform Administrator'), 'PATCH/DELETE /api/admin/users/[id] must prevent locking out last active ADMIN');
assert(userByIdApi.includes("requireAdminPermission(request, 'delete:users'"), 'DELETE /api/admin/users/[id] must enforce delete:users permission');

// 4. Consolidated DB-backed APIs exist
for (const apiPath of [
  'src/app/api/admin/roles/route.ts',
  'src/app/api/admin/roles/[id]/route.ts',
  'src/app/api/admin/security/route.ts',
  'src/app/api/admin/audit-logs/route.ts',
  'src/app/api/admin/settings/route.ts',
  'src/app/api/admin/commissions/policy/route.ts',
  'src/app/api/admin/hierarchy/positions/route.ts',
  'src/app/api/admin/hierarchy/members/route.ts',
  'src/app/api/admin/finance/ledger/route.ts',
  'src/app/api/admin/finance/settlements/route.ts'
]) {
  assert(fs.existsSync(path.join(root, apiPath)), `Missing consolidated Admin API: ${apiPath}`);
}

// 5. Consolidated Admin UI modules wired in unified /admin
const adminPage = read('src/app/admin/page.tsx');
for (const mod of ['ResellerModule', 'DeliveryMenModule', 'AdminUsersModule', 'RBACModule', 'SecurityModule', 'SettingsModule', 'AuditModule', 'PaymentModule']) {
  assert(adminPage.includes(mod), `Unified /admin/page.tsx must mount ${mod}`);
}

const sidebar = read('src/components/admin/admin-sidebar.tsx');
assert(sidebar.includes('navSearch'), 'AdminSidebar must include searchable navigation');
assert(sidebar.includes('/admin/system-health'), 'AdminSidebar must include System Health link');
assert(sidebar.includes("'resellers'") && sidebar.includes("'delivery-men'"), 'AdminSidebar must include Resellers and Delivery Personnel');

console.log('ALL UNIFIED ADMIN CONSOLIDATION & SECURITY CHECKS PASSED');
