import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('Running Reseller Ecosystem & Multi-Tenant Isolation test suite...');

// 1. Strict server-side ownership & privacy protection across Reseller APIs
const refApi = read('src/app/api/reseller/referrals/route.ts');
assert(refApi.includes('requireReseller(request)'), 'Referrals API must enforce requireReseller');
assert(refApi.includes('referrerUserId: userId'), 'Referrals API must scope attributions strictly to reseller userId');
assert(refApi.includes('userId,') && refApi.includes('financialLedgerEntry.findMany'), 'Referrals API must scope commission ledger strictly to reseller userId');

const notifApi = read('src/app/api/reseller/notifications/route.ts');
assert(notifApi.includes('requireReseller(request)'), 'Notifications API must enforce requireReseller');
assert(notifApi.includes('userId: context.user.id'), 'Notifications API must scope strictly to reseller userId');

const dashApi = read('src/app/api/reseller/dashboard/route.ts');
assert(!dashApi.includes('images.unsplash.com/photo-1523275335684'), 'Dashboard API must not hardcode placeholder Unsplash image');
assert(dashApi.includes('referredCustomersCount'), 'Dashboard API must return real referredCustomersCount');
assert(dashApi.includes('referralCode: user?.referralCode'), 'Dashboard API must return real referralCode');

// 2. Reseller Portal UI & Extra Modules
const resellerPage = read('src/app/reseller/page.tsx');
for (const tab of ['dashboard', 'products', 'referrals', 'orders', 'customers', 'wallet', 'withdrawals', 'analytics', 'reports', 'notifications', 'profile']) {
  assert(resellerPage.includes(`'${tab}'`), `Reseller Portal missing tab: ${tab}`);
}

const extraMods = read('src/components/reseller/reseller-extra-modules.tsx');
for (const fn of [
  'export function ResellerReferralsModule',
  'export function ResellerReportsModule',
  'export function ResellerNotificationsModule'
]) {
  assert(extraMods.includes(fn), `Missing module ${fn}`);
}
assert(!extraMods.includes('bg-slate-950') && !extraMods.includes('bg-gray-950'), 'Reseller extra modules must stay in Light Mode');

console.log('ALL RESELLER ECOSYSTEM & ISOLATION TESTS PASSED');
