import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const css = fs.readFileSync(path.join(root, 'src/app/globals.css'), 'utf8');

// 1. Verify all 6 distinct glass surface classes + ambient backdrops + mobile/a11y/print rules
for (const cls of [
  '.glass-primary',
  '.glass-secondary',
  '.glass-elevated',
  '.glass-subtle',
  '.glass-nav',
  '.glass-modal',
  '.zb-ambient-bg',
  '.zb-dashboard-bg',
  'prefers-reduced-motion: reduce',
  '@media print',
  '@media (max-width: 768px)'
]) {
  assert.ok(css.includes(cls), `globals.css missing Glassmorphism token/rule: ${cls}`);
}

// 2. Verify all 10 reusable Glass UI primitives exist
const glassUi = fs.readFileSync(path.join(root, 'src/components/ui/glass.tsx'), 'utf8');
const expectedExports = [
  'export function GlassSurface',
  'export function GlassCard',
  'export function GlassButton',
  'export function GlassModal',
  'export function GlassInput',
  'export function GlassSelect',
  'export function GlassBadge',
  'export function GlassStatCard',
  'export function GlassTable',
  'export function GlassEmptyState'
];
for (const exp of expectedExports) {
  assert.ok(glassUi.includes(exp), `glass.tsx missing export: ${exp}`);
}

// 3. Verify comprehensive coverage across navigation, auth, storefront, dashboards, and admin consoles
const checks = [
  ['src/app/page.tsx', 'glass-'],
  ['src/app/checkout/page.tsx', 'glass-'],
  ['src/app/product/[id]/page.tsx', 'glass-'],
  ['src/app/wishlist/page.tsx', 'glass-'],
  ['src/app/customer/auth/page.tsx', 'glass-primary'],
  ['src/components/navbar.tsx', 'glass-nav'],
  ['src/components/mobile-header.tsx', 'glass-nav'],
  ['src/components/mobile-bottom-navigation.tsx', 'glass-nav'],
  ['src/components/admin/admin-layout.tsx', 'zb-dashboard-bg'],
  ['src/components/admin/admin-sidebar.tsx', 'glass-nav'],
  ['src/components/admin/admin-topnav.tsx', 'glass-nav'],
  ['src/app/admin/hierarchy/page.tsx', 'glass-primary'],
  ['src/app/admin/finance/page.tsx', 'glass-primary'],
  ['src/app/admin/delivery-network/page.tsx', 'glass-primary'],
  ['src/app/admin/identity/page.tsx', 'glass-primary'],
  ['src/app/seller/page.tsx', 'glass-'],
  ['src/app/delivery/page.tsx', 'glass-'],
  ['src/app/staff/warehouse/page.tsx', 'glass-']
];

for (const [rel, token] of checks) {
  const content = fs.readFileSync(path.join(root, rel), 'utf8');
  assert.ok(content.includes(token), `${rel} should use ${token}`);
}

console.log('ALL COMPLETE GLASSMORPHISM DESIGN SYSTEM CHECKS PASSED:', {
  surfaceTokensVerified: 11,
  reusablePrimitivesVerified: expectedExports.length,
  transformedSurfacesVerified: checks.length
});
