import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const frontendDir = path.resolve('c:/Work/Zibonbaba.com website 13.11.2026/frontend');
const require = createRequire(path.join(frontendDir, 'package.json'));

for (const envFile of ['.env.local', '.env']) {
  const full = path.join(frontendDir, envFile);
  if (fs.existsSync(full)) {
    for (const line of fs.readFileSync(full, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) {
        process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
      }
    }
  }
}

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  // 1. Recoverable backup of all existing Product & ProductVariant records
  const existingProducts = await prisma.product.findMany({
    include: { variants: true }
  });

  const backupDir = path.join(frontendDir, 'prisma', 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const backupPath = path.join(backupDir, 'pre-product-image-migration-backup.json');
  fs.writeFileSync(
    backupPath,
    JSON.stringify({ createdAt: new Date().toISOString(), products: existingProducts }, null, 2),
    'utf8'
  );

  // 2. Apply strictly additive DDL idempotently
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "ProductImage" (
      "id" TEXT NOT NULL,
      "productId" TEXT NOT NULL,
      "storageKey" TEXT,
      "imageUrl" TEXT NOT NULL,
      "originalFilename" TEXT,
      "altText" TEXT,
      "mimeType" TEXT,
      "fileSize" INTEGER,
      "sortOrder" INTEGER NOT NULL DEFAULT 0,
      "isPrimary" BOOLEAN NOT NULL DEFAULT false,
      "sourceType" TEXT NOT NULL DEFAULT 'UPLOAD',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "ProductImage_pkey" PRIMARY KEY ("id"),
      CONSTRAINT "ProductImage_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE
    );
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "ProductImage_productId_sortOrder_idx" ON "ProductImage"("productId", "sortOrder");
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "ProductImage_productId_isPrimary_idx" ON "ProductImage"("productId", "isPrimary");
  `);

  // 3. Migrate existing product images from ProductVariant.attributes JSON without losing any image
  let migratedProducts = 0;
  let migratedImages = 0;

  for (const prod of existingProducts) {
    const existingRows = await prisma.$queryRawUnsafe(
      `SELECT count(*)::int AS cnt FROM "ProductImage" WHERE "productId" = $1`,
      prod.id
    );
    if (existingRows[0]?.cnt > 0) continue;

    const collectedUrls = [];
    for (const v of prod.variants) {
      if (!v.attributes) continue;
      try {
        const parsed = typeof v.attributes === 'string' ? JSON.parse(v.attributes) : v.attributes;
        if (parsed?.image && typeof parsed.image === 'string' && parsed.image.trim()) {
          if (!collectedUrls.includes(parsed.image.trim())) collectedUrls.push(parsed.image.trim());
        }
        if (Array.isArray(parsed?.images)) {
          for (const u of parsed.images) {
            if (typeof u === 'string' && u.trim() && !collectedUrls.includes(u.trim())) {
              collectedUrls.push(u.trim());
            }
          }
        }
      } catch (_) {}
    }

    if (collectedUrls.length > 0) {
      migratedProducts++;
      for (let i = 0; i < collectedUrls.length; i++) {
        const url = collectedUrls[i];
        const isSupabase = url.includes('.supabase.co/storage/v1/object/public/');
        const storageKey = isSupabase ? url.split('/storage/v1/object/public/')[1] || null : null;
        await prisma.$executeRawUnsafe(
          `INSERT INTO "ProductImage" ("id","productId","storageKey","imageUrl","altText","sortOrder","isPrimary","sourceType","createdAt","updatedAt")
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW(),NOW())`,
          crypto.randomUUID(),
          prod.id,
          storageKey,
          url,
          prod.name,
          i,
          i === 0,
          isSupabase ? 'UPLOAD' : 'LEGACY_MIGRATED'
        );
        migratedImages++;
      }
    }
  }

  console.log(
    JSON.stringify(
      {
        backupPath,
        totalProductsInspected: existingProducts.length,
        migratedProducts,
        migratedImages
      },
      null,
      2
    )
  );
}

main()
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
