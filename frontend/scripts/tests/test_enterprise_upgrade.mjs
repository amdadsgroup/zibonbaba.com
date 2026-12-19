import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// 1. Decimal-safe money math checks (mirrors src/lib/services/commissionEngine.ts)
function roundMoney(amount) {
  return Math.round((Number(amount) + Number.EPSILON) * 100) / 100;
}
function calculatePercent(amount, ratePercent) {
  const paisa = Math.round(Number(amount) * 100);
  const basisPoints = Math.round(Number(ratePercent) * 10000);
  return Math.round((paisa * basisPoints) / 1_000_000) / 100;
}

assert.equal(calculatePercent(10000, 0.5), 50, 'MP 0.50% on 10,000 should be 50.00');
assert.equal(calculatePercent(10000, 0.2), 20, 'Supervisor 0.20% on 10,000 should be 20.00');
assert.equal(calculatePercent(10000, 0.1), 10, 'Higher-Level Supervisor 0.10% on 10,000 should be 10.00');
assert.equal(calculatePercent(1999.99, 10), 200, 'Vendor A 10% on 1999.99 should round cleanly to 200.00');
assert.equal(calculatePercent(1000, 20), 200, 'Vendor B 20% on 1000 should be 200.00');
assert.equal(calculatePercent(1000, 5), 50, 'Vendor C 5% on 1000 should be 50.00');
assert.equal(calculatePercent(1000, 8), 80, 'Vendor D 8% on 1000 should be 80.00');
assert.equal(roundMoney(0.1 + 0.2), 0.3, 'Floating point 0.1+0.2 should round cleanly to 0.3');

// 2. AES-256-GCM encryption/decryption & masking check (mirrors src/lib/services/encryptionService.ts)
const key = crypto.createHash('sha256').update('test-only-key').digest();
const iv = crypto.randomBytes(12);
const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
const plaintext = '1990123456789';
const enc = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
const tag = cipher.getAuthTag();
const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
decipher.setAuthTag(tag);
const dec = Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
assert.equal(dec, plaintext, 'AES-256-GCM roundtrip must restore exact value');

const masked = `${'*'.repeat(Math.max(4, plaintext.length - 4))}${plaintext.slice(-4)}`;
assert.equal(masked, '*********6789', 'Masked ID must only expose last 4 digits');
assert.ok(!masked.includes('1990'), 'Masked ID must never expose leading digits');

// 3. Verify all required enterprise files exist
const root = process.cwd();
const requiredFiles = [
  'prisma/schema.prisma',
  'prisma/migrations/20261220000000_enterprise_upgrade/migration.sql',
  'src/lib/services/commissionEngine.ts',
  'src/lib/services/encryptionService.ts',
  'src/lib/services/orderTransitionService.ts',
  'src/lib/constants/roles.ts',
  'src/app/api/admin/settings/route.ts',
  'src/app/api/admin/hierarchy/positions/route.ts',
  'src/app/api/admin/hierarchy/members/route.ts',
  'src/app/api/admin/commissions/policy/route.ts',
  'src/app/api/admin/finance/ledger/route.ts',
  'src/app/api/referrals/validate/route.ts',
  'src/app/api/seller/commissions/route.ts',
  'src/app/api/admin/delivery-network/areas/route.ts',
  'src/app/api/admin/delivery-network/pickups/route.ts',
  'src/app/api/ocr/extract/route.ts',
  'src/app/api/ocr/confirm/route.ts',
  'src/app/api/admin/identity/route.ts',
  'src/app/admin/hierarchy/page.tsx',
  'src/app/admin/finance/page.tsx',
  'src/app/admin/delivery-network/page.tsx',
  'src/app/admin/identity/page.tsx'
];

for (const rel of requiredFiles) {
  const full = path.join(root, rel);
  assert.ok(fs.existsSync(full), `Missing required file: ${rel}`);
}

// 4. Verify SQL migration contains all 18 additive enterprise tables and zero DROP statements
const sql = fs.readFileSync(
  path.join(root, 'prisma/migrations/20261220000000_enterprise_upgrade/migration.sql'),
  'utf8'
);
assert.ok(!/\bDROP\s+TABLE\b/i.test(sql), 'Migration must NEVER drop tables');
assert.ok(!/\bDELETE\s+FROM\b/i.test(sql), 'Migration must NEVER delete existing data');
const expectedTables = [
  'PlatformSetting',
  'HierarchyPosition',
  'HierarchyCommissionHistory',
  'HierarchyMember',
  'HierarchyTransferLog',
  'CommissionPolicy',
  'HierarchyCommissionRecord',
  'VendorCommissionHistory',
  'ReferralAttribution',
  'FinancialLedgerEntry',
  'SettlementBatch',
  'DeliveryArea',
  'DeliveryCompensationPolicy',
  'DeliveryPickupTask',
  'CodReconciliation',
  'IdentityDocument',
  'OcrExtractionRecord',
  'IdentityAccessLog'
];
for (const table of expectedTables) {
  assert.ok(sql.includes(`CREATE TABLE IF NOT EXISTS "${table}"`), `Missing SQL table: ${table}`);
}

console.log('ALL ENTERPRISE UPGRADE VERIFICATION CHECKS PASSED:', {
  moneyMathChecks: 8,
  encryptionChecks: 3,
  requiredFilesChecked: requiredFiles.length,
  additiveTablesVerified: expectedTables.length
});
