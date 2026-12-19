import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const srcDir = path.join(process.cwd(), 'src');

// 1. Canonical /customer/auth page exists with LOGIN | CREATE ACCOUNT tabs, redirect preservation, forgot password, and referral validation
const authPage = fs.readFileSync(path.join(srcDir, 'app/customer/auth/page.tsx'), 'utf8');
assert.ok(authPage.includes("type AuthMode = 'login' | 'register'"), 'Canonical auth page must support login & register modes');
assert.ok(authPage.includes('role="tablist"'), 'Canonical auth page must include segmented tab switcher');
assert.ok(authPage.includes('/api/referrals/validate'), 'Canonical auth page must validate referral codes live');
assert.ok(authPage.includes('/api/auth/register'), 'Canonical auth page must use canonical /api/auth/register');
assert.ok(authPage.includes("searchParams.get('redirect')"), 'Canonical auth page must preserve ?redirect=');
assert.ok(authPage.includes('/forgot-password'), 'Canonical auth page must link to /forgot-password');

// 2. All 4 legacy customer auth routes redirect cleanly to /customer/auth
for (const [rel, expectedMode] of [
  ['app/login/page.tsx', 'login'],
  ['app/register/page.tsx', 'register'],
  ['app/customer/login/page.tsx', 'login'],
  ['app/customer/register/page.tsx', 'register']
]) {
  const code = fs.readFileSync(path.join(srcDir, rel), 'utf8');
  assert.ok(code.includes('redirect(`/customer/auth?'), `${rel} must redirect to /customer/auth`);
  assert.ok(code.includes(`qs.set('mode', '${expectedMode}')`), `${rel} must preserve mode=${expectedMode}`);
}

// 3. Navbar "Login or Register" links to /customer/auth?mode=login & obsolete AuthModal is gone
const navbar = fs.readFileSync(path.join(srcDir, 'components/navbar.tsx'), 'utf8');
assert.ok(!navbar.includes('function AuthModal'), 'Obsolete inline AuthModal must be removed from navbar.tsx');
assert.ok(!navbar.includes('showAuthModal'), 'showAuthModal state must be removed from navbar.tsx');
assert.ok(navbar.includes('href="/customer/auth?mode=login"'), 'Navbar Login or Register button must navigate to /customer/auth?mode=login');

// 4. Footer Customer Care links point to /customer/auth?mode=login and /customer/auth?mode=register
const footer = fs.readFileSync(path.join(srcDir, 'components/footer.tsx'), 'utf8');
assert.ok(footer.includes('href="/customer/auth?mode=login"'), 'Footer Customer Sign In must link to /customer/auth?mode=login');
assert.ok(footer.includes('href="/customer/auth?mode=register"'), 'Footer Create Customer Account must link to /customer/auth?mode=register');

// 5. Checkout & Mobile & Middleware all point to /customer/auth
const checkout = fs.readFileSync(path.join(srcDir, 'app/checkout/page.tsx'), 'utf8');
assert.ok(checkout.includes('/customer/auth?mode=login&redirect=%2Fcheckout'), 'Checkout login must preserve /checkout redirect');

const mobileHeader = fs.readFileSync(path.join(srcDir, 'components/mobile-header.tsx'), 'utf8');
assert.ok(mobileHeader.includes('href="/customer/auth?mode=login"'), 'Mobile header must link to /customer/auth?mode=login');

const mobileDash = fs.readFileSync(path.join(srcDir, 'components/mobile-dashboard.tsx'), 'utf8');
assert.ok(mobileDash.includes('href="/customer/auth?mode=login"'), 'Mobile dashboard login must link to /customer/auth?mode=login');
assert.ok(mobileDash.includes('href="/customer/auth?mode=register"'), 'Mobile dashboard register must link to /customer/auth?mode=register');

const middleware = fs.readFileSync(path.join(srcDir, 'middleware.ts'), 'utf8');
assert.ok(middleware.includes("pathname === '/customer/auth'"), 'Middleware must allow /customer/auth');
assert.ok(middleware.includes("new URL('/customer/auth', request.url)"), 'Middleware must redirect protected /account to /customer/auth');

console.log('ALL CANONICAL /customer/auth UNIFICATION TESTS PASSED:', {
  canonicalPageChecks: 6,
  legacyRedirectsVerified: 4,
  navbarModalRemoved: true,
  entryPointsVerified: 8
});
