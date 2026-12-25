import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSeller } from '@/lib/auth';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('query');
  const category = searchParams.get('category');
  const minPrice = searchParams.get('minPrice');
  const maxPrice = searchParams.get('maxPrice');

  try {
    const minVal = minPrice ? parseFloat(minPrice) : 0;
    const maxVal = maxPrice ? parseFloat(maxPrice) : 999999;

    let whereClause: any = {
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
        { name: { contains: query } },
        { description: { contains: query } }
      ];
    }

    const dbProducts = await prisma.product.findMany({
      where: whereClause,
      take: 48,
      select: {
        id: true,
        name: true,
        basePrice: true,
        description: true,
        store: { select: { name: true } },
        category: { select: { name: true } },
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

      let customImage: string | null = null;
      try {
        if (mainVariant?.attributes) {
          const parsed = typeof mainVariant.attributes === 'string' ? JSON.parse(mainVariant.attributes) : mainVariant.attributes;
          if (parsed?.image) customImage = parsed.image;
          else if (Array.isArray(parsed?.images) && parsed.images[0]) customImage = parsed.images[0];
        }
      } catch (_) {}

      const displayImage = customImage || '';

      return {
        id: p.id,
        name: p.name,
        price: p.basePrice,
        category: p.category?.name || 'Uncategorized',
        rating: null,
        image: displayImage,
        sku,
        stock: totalStock,
        vendor: p.store?.name || 'Verified Seller',
        description: p.description || ''
      };
    });

    return NextResponse.json(
      { products: formattedProducts },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, max-age=0'
        }
      }
    );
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
    const { name, price, category, stock, sku, description, attributes, storeId } = body;
    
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

      return prod;
    });

    return NextResponse.json({ message: 'SKU published successfully.', product: newProduct }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
