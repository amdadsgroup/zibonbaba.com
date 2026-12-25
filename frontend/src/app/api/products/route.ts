import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSeller } from '@/lib/auth';
import {
  normalizeImageInputs,
  resolveProductImages,
  syncProductImages
} from '@/lib/services/productImageService';
import { getOrSetCache, invalidatePublicCatalogCache, publicCacheHeaders } from '@/lib/cache';

export async function GET(request: Request) {
  const startedAt = Date.now();
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get('query') || '').trim();
  const category = (searchParams.get('category') || '').trim();
  const minPrice = searchParams.get('minPrice');
  const maxPrice = searchParams.get('maxPrice');
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '48', 10) || 48));

  try {
    const minVal = minPrice ? parseFloat(minPrice) : 0;
    const maxVal = maxPrice ? parseFloat(maxPrice) : 999999;

    const cacheKey = `products:q=${query.toLowerCase()}:c=${category}:min=${minVal}:max=${maxVal}:p=${page}:l=${limit}`;

    const { data, hit } = await getOrSetCache(cacheKey, 30_000, async () => {
      const whereClause: any = {
        status: 'PUBLISHED',
        store: { isApproved: true },
        basePrice: { gte: minVal, lte: maxVal }
      };

      if (category && category !== 'All') {
        whereClause.category = {
          name: category
        };
      }

      if (query) {
        whereClause.OR = [
          { name: { contains: query, mode: 'insensitive' } },
          { description: { contains: query, mode: 'insensitive' } }
        ];
      }

      const dbProducts = await prisma.product.findMany({
        where: whereClause,
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: (page - 1) * limit,
        select: {
          id: true,
          name: true,
          basePrice: true,
          description: true,
          store: { select: { name: true } },
          category: { select: { name: true } },
          images: {
            orderBy: { sortOrder: 'asc' },
            select: {
              id: true,
              imageUrl: true,
              altText: true,
              sortOrder: true,
              isPrimary: true,
              sourceType: true
            }
          },
          variants: {
            select: {
              sku: true,
              attributes: true,
              inventory: { select: { quantity: true } }
            }
          }
        }
      });

      const formattedProducts = dbProducts.map((p) => {
        const totalStock = p.variants.reduce((total, v) => {
          return total + v.inventory.reduce((sum, inv) => sum + inv.quantity, 0);
        }, 0);

        const mainVariant = p.variants[0];
        const sku = mainVariant ? mainVariant.sku : 'SKU-NONE';
        const resolved = resolveProductImages(p);

        return {
          id: p.id,
          name: p.name,
          price: p.basePrice,
          category: p.category?.name || 'Uncategorized',
          rating: null,
          image: resolved.primaryImage,
          images: resolved.images,
          gallery: resolved.gallery,
          sku,
          stock: totalStock,
          vendor: p.store?.name || 'Verified Seller',
          description: p.description || ''
        };
      });

      return { products: formattedProducts, page, limit };
    });

    const dur = Date.now() - startedAt;
    return NextResponse.json(data, {
      status: 200,
      headers: publicCacheHeaders(30, 120, hit, dur)
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireSeller(request);
    if (auth.error || !auth.context) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status || 401 });
    }

    const body = await request.json();
    const { name, price, category, stock, sku, description, attributes, storeId, image, images } = body;
    
    if (!name || !price || !sku) {
      return NextResponse.json({ error: 'Name, Base Price and SKU are required.' }, { status: 400 });
    }

    let dbCategory = await prisma.category.findUnique({ where: { name: category } });
    if (!dbCategory) {
      dbCategory = await prisma.category.create({
        data: { name: category, slug: category.toLowerCase().replace(/\s+/g, '-') }
      });
    }

    const isAdmin = auth.context.user.role === 'ADMIN';
    let store =
      isAdmin && storeId
        ? await prisma.store.findUnique({ where: { id: storeId } })
        : auth.context.store
        ? await prisma.store.findUnique({ where: { id: auth.context.store.id } })
        : null;

    if (!store) {
      return NextResponse.json({ error: 'No authorized vendor store found for this account.' }, { status: 400 });
    }

    const existingVariant = await prisma.productVariant.findUnique({ where: { sku: sku.toUpperCase() } });
    if (existingVariant) {
      return NextResponse.json({ error: 'SKU code is already registered in catalog.' }, { status: 400 });
    }

    const newProduct = await prisma.$transaction(async (tx) => {
      const prod = await tx.product.create({
        data: {
          storeId: store.id,
          categoryId: dbCategory.id,
          name,
          basePrice: parseFloat(price),
          description,
          status: 'PUBLISHED'
        }
      });

      const variant = await tx.productVariant.create({
        data: {
          productId: prod.id,
          sku: sku.toUpperCase(),
          attributes: JSON.stringify(attributes || {}),
          price: parseFloat(price)
        }
      });

      const wh = await tx.warehouse.findFirst({ where: { storeId: store.id } });
      const qty = parseInt(stock) || 0;

      await tx.inventory.create({
        data: {
          variantId: variant.id,
          warehouseId: wh ? wh.id : null,
          quantity: qty,
          reorderPoint: 10
        }
      });

      const normalized = normalizeImageInputs(images, image, name);
      await syncProductImages(tx, prod.id, normalized, name);

      return prod;
    });

    invalidatePublicCatalogCache();
    return NextResponse.json({ message: 'SKU published successfully.', product: newProduct }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
