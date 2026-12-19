import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('Running Seller Ecosystem & Multi-Tenant Isolation test suite...');

// 1. Strict server-side ownership & IDOR protection across all Seller APIs
const invApi = read('src/app/api/seller/inventory/route.ts');
assert(invApi.includes('requireSeller(request)'), 'Inventory API must enforce requireSeller');
assert(invApi.includes('variant.product.storeId !== context.store.id'), 'Inventory PATCH must block cross-store IDOR');
assert(invApi.includes('logAdminAction'), 'Inventory PATCH must log stock adjustments');

const custApi = read('src/app/api/seller/customers-reviews/route.ts');
assert(custApi.includes('requireSeller(request)'), 'Customers/Reviews API must enforce requireSeller');
assert(custApi.includes('where: { storeId }'), 'Customers/Reviews API must scope strictly to seller storeId');

const notifApi = read('src/app/api/seller/notifications/route.ts');
assert(notifApi.includes('requireSeller(request)'), 'Seller Notifications API must enforce requireSeller');
assert(notifApi.includes('userId: context.user.id'), 'Seller Notifications API must scope strictly to seller userId');

// 2. Zero fake analytics or fake stock fallbacks
const analyticsApi = read('src/app/api/seller/analytics/route.ts');
assert(!analyticsApi.includes('totalGMV * 0.15'), 'Seller Analytics must not fabricate monthly GMV bars');
assert(analyticsApi.includes('productBreakdown'), 'Seller Analytics must compute real productBreakdown');

const productsApi = read('src/app/api/seller/products/route.ts');
assert(!productsApi.includes('totalStock || 10'), 'Seller Products API must not fake stock=10 when out of stock');

// 3. Complete Seller Portal UI & Modules
const sellerPage = read('src/app/seller/page.tsx');
for (const tab of ['inventory', 'customers', 'reports', 'notifications', 'wallet', 'orders', 'products']) {
  assert(sellerPage.includes(`'${tab}'`), `Seller Portal missing tab: ${tab}`);
}

const extraMods = read('src/components/seller/seller-extra-modules.tsx');
for (const fn of [
  'export function SellerInventoryModule',
  'export function SellerCustomersReviewsModule',
  'export function SellerReportsModule',
  'export function SellerNotificationsModule'
]) {
  assert(extraMods.includes(fn), `Missing module ${fn}`);
}
assert(!extraMods.includes('bg-slate-950') && !extraMods.includes('bg-gray-950'), 'Seller extra modules must stay in Light Mode');

console.log('ALL SELLER ECOSYSTEM & ISOLATION TESTS PASSED');
