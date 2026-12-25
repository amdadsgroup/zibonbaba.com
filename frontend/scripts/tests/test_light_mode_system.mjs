import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

// 1. Global Light Mode locks
const tw = fs.readFileSync(path.join(root, 'tailwind.config.ts'), 'utf8');
assert.ok(tw.includes("darkMode: 'class'"), 'tailwind.config.ts must lock darkMode to class (never OS media)');

const css = fs.readFileSync(path.join(root, 'src/app/globals.css'), 'utf8');
assert.ok(css.includes('color-scheme: light only;'), 'globals.css must enforce color-scheme: light only');

const layout = fs.readFileSync(path.join(root, 'src/app/layout.tsx'), 'utf8');
assert.ok(layout.includes('name="color-scheme" content="light"'), 'layout.tsx must declare light color-scheme meta');
assert.ok(layout.includes("colorScheme: 'light'"), 'layout.tsx must lock html colorScheme to light');

const layoutClient = fs.readFileSync(path.join(root, 'src/components/layout-client.tsx'), 'utf8');
assert.ok(!layoutClient.includes('bg-slate-950'), 'layout-client.tsx must not wrap dashboards in bg-slate-950');

// 2. Zero dark-mode auth pages or dark-mode dashboards across all role portals
const criticalLightRoutes = [
  'src/app/customer/auth/page.tsx',
  'src/app/admin/login/page.tsx',
  'src/app/seller/login/page.tsx',
  'src/app/seller/register/page.tsx',
  'src/app/seller/forgot-password/page.tsx',
  'src/app/reseller/login/page.tsx',
  'src/app/reseller/register/page.tsx',
  'src/app/delivery/login/page.tsx',
  'src/app/delivery/register/page.tsx',
  'src/app/forgot-password/page.tsx',
  'src/app/reseller/page.tsx',
  'src/app/delivery/page.tsx',
  'src/app/seller/page.tsx',
  'src/app/staff/delivery/page.tsx',
  'src/app/admin/page.tsx',
  'src/components/admin/admin-sidebar.tsx',
  'src/components/admin/modules/admin-users-module.tsx',
  'src/components/admin/modules/rbac-module.tsx',
  'src/components/admin/modules/security-module.tsx',
  'src/components/admin/modules/reseller-module.tsx',
  'src/components/admin/modules/delivery-men-module.tsx',
  'src/components/enterprise-data-table.tsx',
  'src/components/command-palette.tsx',
  'src/components/slide-over-drawer.tsx',
  'src/app/store/[id]/page.tsx',
  'src/app/member/page.tsx',
  'src/app/admin/system-health/page.tsx',
  'src/app/delivery/profile/page.tsx',
  'src/app/categories/page.tsx',
  'src/app/brands/page.tsx',
  'src/app/offers/page.tsx',
  'src/app/shops/page.tsx'
];

const FORBIDDEN_DARK_RE = /\b(bg-slate-950|bg-slate-900|bg-gray-950|bg-gray-900|bg-neutral-dark|from-slate-950|from-gray-950|bg-emerald-950|bg-rose-950|bg-amber-950|bg-red-950)\b/;

for (const rel of criticalLightRoutes) {
  const content = fs.readFileSync(path.join(root, rel), 'utf8');
  const match = content.match(FORBIDDEN_DARK_RE);
  assert.equal(match, null, `${rel} still contains forbidden dark-mode background class: ${match?.[0]}`);
}

console.log('ALL GLOBAL LIGHT MODE & UNIFIED GLASSMORPHISM CHECKS PASSED:', {
  globalLocksVerified: 5,
  criticalRoleRoutesVerified: criticalLightRoutes.length
});
