import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('Running Unified Homepage (Desktop + Mobile) test suite...');

const page = read('src/app/page.tsx');
assert(!page.includes('MobileHomepage'), 'page.tsx must not render a separate MobileHomepage');
assert(!fs.existsSync(path.join(root, 'src/components/mobile-homepage.tsx')), 'Duplicate mobile-homepage.tsx must be removed');
assert(page.includes("mobileTab === 'categories'") && page.includes("mobileTab === 'cart'"), 'Bottom-nav tab views must remain');

for (const section of ['Featured Campaigns', 'Category Discovery', 'Featured Deals', 'Product Catalog', 'Featured Shops', 'Marketplace Benefits']) {
  assert(page.includes(`aria-label="${section}"`), `Unified homepage missing section: ${section}`);
}
assert(!fs.existsSync(path.join(root, 'src/components/mobile-homepage.tsx')), 'No mobile-only slides/hardcoded banners remain');

const header = read('src/components/mobile-header.tsx');
for (const href of ['/brands', '/offers', '/shops', '/category/apparel-fashion', '/category/electronics', '/wishlist', '/seller/login']) {
  assert(header.includes(href), `Mobile menu missing destination: ${href}`);
}
assert(header.includes('Compare List'), 'Mobile menu missing Compare List');

console.log('ALL UNIFIED HOMEPAGE TESTS PASSED');
