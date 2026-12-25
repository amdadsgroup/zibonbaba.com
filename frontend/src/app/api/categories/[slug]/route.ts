import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { resolveProductImages } from '@/lib/services/productImageService';
import { getOrSetCache, publicCacheHeaders } from '@/lib/cache';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const startedAt = Date.now();
  try {
    const { slug } = await params;
    const cleanSlug = decodeURIComponent(slug || '').trim().toLowerCase();

    const { data, hit } = await getOrSetCache(`category:${cleanSlug}`, 30_000, async () => {
      const category = await prisma.category.findFirst({
        where: {
          OR: [
            { slug: cleanSlug },
            { name: { equals: cleanSlug.replace(/-/g, ' '), mode: 'insensitive' } }
          ]
        }
      });

      if (!category) return null;

      const dbProducts = await prisma.product.findMany({
        where: {
          categoryId: category.id,
          status: 'PUBLISHED',
          store: { isApproved: true }
        },
        orderBy: { createdAt: 'desc' },
        take: 60,
        select: {
          id: true,
          name: true,
          basePrice: true,
          description: true,
          store: { select: { id: true, name: true } },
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
        const resolved = resolveProductImages(p);

        return {
          id: p.id,
          name: p.name,
          price: p.basePrice,
          category: category.name,
          rating: null,
          image: resolved.primaryImage,
          images: resolved.images,
          gallery: resolved.gallery,
          sku: mainVariant?.sku || 'SKU-NONE',
          stock: totalStock,
          vendor: p.store?.name || 'Verified Seller',
          description: p.description || ''
        };
      });

      return {
        category: {
          id: category.id,
          name: category.name,
          slug: category.slug,
          productCount: products.length
        },
        products
      };
    });

    if (!data) {
      return NextResponse.json(
        { error: 'Category not found or no longer active.' },
        { status: 404 }
      );
    }

    const dur = Date.now() - startedAt;
    return NextResponse.json(data, {
      headers: publicCacheHeaders(30, 120, hit, dur)
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
