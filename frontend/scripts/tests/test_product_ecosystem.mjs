import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

// 1. Zero hardcoded demo products in useStore.ts
const store = fs.readFileSync(path.join(root, 'src/store/useStore.ts'), 'utf8');
assert.ok(!store.includes("id: 'init-1'"), 'useStore.ts must not contain hardcoded init-1 demo product');
assert.ok(!store.includes('GadgetSphere'), 'useStore.ts must not contain hardcoded demo vendor GadgetSphere');
assert.ok(store.includes('products: []'), 'useStore.ts must initialize products to empty array');

// 2. /api/homepage & /api/products enforce identical visibility rules & no fabricated ratings/stock
for (const rel of ['src/app/api/homepage/route.ts', 'src/app/api/products/route.ts']) {
  const api = fs.readFileSync(path.join(root, rel), 'utf8');
  assert.ok(api.includes("status: 'PUBLISHED'"), `${rel} must filter PUBLISHED products`);
  assert.ok(api.includes('isApproved: true'), `${rel} must filter approved stores`);
  assert.ok(!api.includes('totalStock > 0 ? totalStock : 50'), `${rel} must never fabricate stock=50`);
  assert.ok(api.includes('rating: null'), `${rel} must not fabricate synthetic ratings`);
  assert.ok(api.includes('no-store'), `${rel} must not serve stale cached catalog`);
}

// 3. /product catalog fixes $500 bug and renders honest empty state
const catalog = fs.readFileSync(path.join(root, 'src/app/product/page.tsx'), 'utf8');
assert.ok(!catalog.includes('useState(500)'), 'product/page.tsx must not default maxPrice to 500');
assert.ok(!catalog.includes('$500'), 'product/page.tsx must use BDT ৳ instead of $500');
assert.ok(catalog.includes('No products available yet'), 'product/page.tsx must show honest empty state');
assert.ok(catalog.includes('fetchHomepage'), 'product/page.tsx must fetch real data on mount');

console.log('ALL PRODUCT ECOSYSTEM & ZERO-DEMO-DATA CHECKS PASSED:', {
  mockFallbacksRemoved: true,
  apiVisibilitySynced: 2,
  catalogFixesVerified: 4
});
