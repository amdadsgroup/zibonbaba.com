import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('Running Multi-Role Dashboard Ecosystem verification suite...');

// 1. Shared Glass Dashboard Primitives
const glass = read('src/components/ui/glass.tsx');
for (const sym of [
  'export function DashboardPageHeader',
  'export function DashboardChartCard',
  'export function DashboardLoadingState',
  'export function DashboardErrorState',
  'export function GlassStatCard',
  'export function GlassEmptyState'
]) {
  assert(glass.includes(sym), `Missing shared primitive ${sym} in glass.tsx`);
}
console.log('PASS: Shared Glass dashboard primitives verified');

// 2. Member & Supervisor Hierarchy Dashboard + API
const memberApi = read('src/app/api/member/dashboard/route.ts');
assert(memberApi.includes('getAuthUser'), 'Member API must require authentication');
assert(memberApi.includes('hierarchyMember.findUnique'), 'Member API must query HierarchyMember');
assert(memberApi.includes('hierarchyCommissionRecord.findMany'), 'Member API must query HierarchyCommissionRecord');
assert(memberApi.includes('liveSettlementEnabled'), 'Member API must expose liveSettlementEnabled');

const memberPage = read('src/app/member/page.tsx');
assert(memberPage.includes('/api/member/dashboard'), 'Member page must fetch /api/member/dashboard');
assert(memberPage.includes('CUSTOMER_CARE.phoneTel'), 'Member page must use centralized Customer Care');
assert(!memberPage.includes('bg-slate-950'), 'Member page must stay in Light Mode');
console.log('PASS: Member & Supervisor Dashboard + API verified');

// 3. Role Routing & Middleware Protection
const roleRoutes = read('src/utils/roleRoutes.ts');
assert(roleRoutes.includes("case 'MP':") && roleRoutes.includes("return '/member'"), 'roleRoutes must map hierarchy roles to /member');
const middleware = read('src/middleware.ts');
assert(middleware.includes("pathname.startsWith('/member')"), 'middleware must protect /member');
console.log('PASS: Role routing and RBAC middleware verified');

// 4. Unified Admin Panel Consolidation & Zero Mock / Sample Arrays
assert(!fs.existsSync(path.join(root, 'src/components/superadmin-layout.tsx')), 'separate superadmin-layout.tsx must be removed');
if (fs.existsSync(path.join(root, 'src/app/superadmin/page.tsx'))) {
  const saPage = read('src/app/superadmin/page.tsx');
  assert(saPage.includes("redirect('/admin") && !saPage.includes('SuperAdminLayout'), 'any legacy /superadmin page must only redirect to /admin without UI');
}
assert(!read('src/components/admin/admin-topnav.tsx').includes('sampleNotifications'), 'admin-topnav must not contain sampleNotifications');
assert(!read('src/components/admin/modules/payment-module.tsx').includes('defaultPayments'), 'payment-module must not contain hardcoded defaultPayments');
assert(!read('src/components/admin/modules/audit-module.tsx').includes('SAMPLE_LOGS'), 'audit-module must not contain SAMPLE_LOGS');
assert(!read('src/components/admin/modules/brand-module.tsx').includes('sampleBrands'), 'brand-module must not contain sampleBrands');
assert(!read('src/components/admin/modules/review-module.tsx').includes('sampleReviews'), 'review-module must not contain sampleReviews');
assert(!read('src/components/admin/modules/notification-module.tsx').includes('SAMPLE_BROADCASTS'), 'notification-module must not contain SAMPLE_BROADCASTS');
assert(!read('src/components/admin/modules/security-module.tsx').includes('SAMPLE_SESSIONS'), 'security-module must not contain SAMPLE_SESSIONS');
console.log('PASS: Super Admin removed and hardcoded mock/sample arrays eliminated from unified Admin Panel');

// 5. Live Backend Integrations in Finance, Delivery Network, Seller, Customer & Reseller Dashboards
assert(read('src/app/admin/finance/page.tsx').includes('/api/admin/finance/settlements'), 'Admin Finance must wire Settlement Batches API');
assert(read('src/app/admin/delivery-network/page.tsx').includes("method: 'POST'"), 'Admin Delivery Network must support creating areas via POST');
assert(read('src/app/seller/page.tsx').includes('/api/seller/commissions'), 'Seller Dashboard must wire /api/seller/commissions');
assert(read('src/app/dashboard/page.tsx').includes('CUSTOMER_CARE.phoneDisplay'), 'Customer Dashboard must include centralized Customer Care');
assert(read('src/app/reseller/page.tsx').includes('Copy Referral Link'), 'Reseller Dashboard must include shareable referral link copy');
console.log('PASS: Finance, Delivery Network, Seller, Customer, and Reseller dashboards verified');

console.log('ALL DASHBOARD ECOSYSTEM TESTS PASSED');
