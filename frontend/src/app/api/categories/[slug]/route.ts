import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const cleanSlug = decodeURIComponent(slug || '').trim().toLowerCase();

    const category = await prisma.category.findFirst({
      where: {
        OR: [
          { slug: cleanSlug },
          { name: { equals: cleanSlug.replace(/-/g, ' '), mode: 'insensitive' } }
        ]
      }
    });

    if (!category) {
      return NextResponse.json(
        { error: 'Category not found or no longer active.' },
        { status: 404 }
      );
    }

    const dbProducts = await prisma.product.findMany({
      where: {
        categoryId: category.id,
        status: 'PUBLISHED',
        store: { isApproved: true }
      },
      orderBy: { createdAt: 'desc' },
      include: {
        store: { select: { id: true, name: true } },
        variants: {
          take: 1,
          select: {
            sku: true,
            attributes: true,
            inventory: { select: { quantity: true } }
          }
        }
      }
    });

    const products = dbProducts.map((p) => {
      const mainVariant = p.variants[0];
      const totalStock = p.variants.reduce(
        (sum, v) => sum + v.inventory.reduce((s, inv) => s + inv.quantity, 0),
        0
      );
      let image = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80';
      try {
        if (mainVariant?.attributes) {
          const parsed =
            typeof mainVariant.attributes === 'string'
              ? JSON.parse(mainVariant.attributes)
              : mainVariant.attributes;
          if (parsed?.image) image = parsed.image;
          else if (Array.isArray(parsed?.images) && parsed.images[0]) image = parsed.images[0];
        }
      } catch (_) {}

      return {
        id: p.id,
        name: p.name,
        price: p.basePrice,
        category: category.name,
        rating: null,
        image,
        sku: mainVariant?.sku || 'SKU-NONE',
        stock: totalStock,
        vendor: p.store?.name || 'Verified Seller',
        description: p.description || ''
      };
    });

    return NextResponse.json(
      {
        category: {
          id: category.id,
          name: category.name,
          slug: category.slug,
          productCount: products.length
        },
        products
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
