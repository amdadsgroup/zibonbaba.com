import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const srcDir = path.join(process.cwd(), 'src');

function walk(dir) {
  let files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files = files.concat(walk(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
  }
  return files;
}

// 1. Zero UI/navigation links to duplicate /customer/login or /customer/register
const allFiles = walk(srcDir);
const staleLinks = [];
for (const file of allFiles) {
  const rel = path.relative(srcDir, file).replace(/\\/g, '/');
  if (rel === 'middleware.ts') continue; // middleware explicitly allows legacy redirect paths
  const content = fs.readFileSync(file, 'utf8');
  if (content.includes('/customer/login') || content.includes('/customer/register')) {
    staleLinks.push(rel);
  }
}
assert.deepEqual(staleLinks, [], `Found stale duplicate customer auth links in: ${staleLinks.join(', ')}`);

// 2. Legacy /customer/login & /customer/register are server redirects to canonical /login & /register
const legacyLogin = fs.readFileSync(path.join(srcDir, 'app/customer/login/page.tsx'), 'utf8');
const legacyRegister = fs.readFileSync(path.join(srcDir, 'app/customer/register/page.tsx'), 'utf8');
assert.ok(legacyLogin.includes("redirect(`/login"), 'Legacy customer login must redirect to /login');
assert.ok(legacyRegister.includes("redirect(`/register"), 'Legacy customer register must redirect to /register');

// 3. Canonical /login & /register share unified Zibonbaba light palette, redirect preservation, and live referral validation
const loginPage = fs.readFileSync(path.join(srcDir, 'app/login/page.tsx'), 'utf8');
const registerPage = fs.readFileSync(path.join(srcDir, 'app/register/page.tsx'), 'utf8');
assert.ok(loginPage.includes('#FFC107') && loginPage.includes('#F8F9FA'), 'Login must use unified Zibonbaba palette');
assert.ok(loginPage.includes("searchParams.get('redirect')"), 'Login must preserve ?redirect=');
assert.ok(registerPage.includes('#FFC107') && registerPage.includes('#F8F9FA'), 'Register must use unified Zibonbaba palette');
assert.ok(registerPage.includes('/api/referrals/validate'), 'Register must validate referral codes live');
assert.ok(registerPage.includes("searchParams.get('redirect')"), 'Register must preserve ?redirect=');

// 4. Middleware redirects unauthenticated /account to /login with ?redirect=
const middleware = fs.readFileSync(path.join(srcDir, 'middleware.ts'), 'utf8');
assert.ok(middleware.includes("new URL('/login', request.url)"), 'Middleware must redirect to canonical /login');
assert.ok(middleware.includes("loginUrl.searchParams.set('redirect', pathname)"), 'Middleware must preserve redirect param');

// 5. Register API enforces server-side referralCodeRequired policy
const registerApi = fs.readFileSync(path.join(srcDir, 'app/api/auth/register/route.ts'), 'utf8');
assert.ok(registerApi.includes('referralCodeRequired'), 'Register API must enforce referralCodeRequired server-side');

console.log('ALL AUTH & ROUTE UNIFICATION TESTS PASSED:', {
  filesScanned: allFiles.length,
  staleDuplicateAuthLinks: 0,
  canonicalChecks: 10
});
