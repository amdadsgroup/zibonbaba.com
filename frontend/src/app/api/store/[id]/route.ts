import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { resolveProductImages } from '@/lib/services/productImageService';
import { getOrSetCache, publicCacheHeaders } from '@/lib/cache';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const startedAt = Date.now();
  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: 'Store ID required.' }, { status: 400 });
    }

    const { data, hit } = await getOrSetCache(`store:${id}`, 30_000, async () => {
      const store = await prisma.store.findFirst({
        where: {
          OR: [
            { id },
            { name: { equals: id, mode: 'insensitive' } }
          ]
        },
        select: {
          id: true,
          name: true,
          description: true,
          logo: true,
          banner: true,
          isApproved: true,
          commissionRate: true,
          createdAt: true,
          owner: {
            select: {
              profile: { select: { fullName: true } }
            }
          },
          products: {
            where: { status: 'PUBLISHED' },
            take: 60,
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              name: true,
              basePrice: true,
              description: true,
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
          }
        }
      });

      if (!store) return null;

      const formattedProducts = store.products.map((p) => {
        let totalStock = 0;
        p.variants.forEach((v) => {
          v.inventory.forEach((inv) => {
            totalStock += inv.quantity;
          });
        });
        const firstVariant = p.variants[0];
        const resolved = resolveProductImages(p);
        return {
          id: p.id,
          name: p.name,
          price: p.basePrice,
          category: p.category?.name || 'General',
          sku: firstVariant?.sku || p.id.slice(0, 8),
          stock: totalStock,
          description: p.description || '',
          vendor: store.name,
          image: resolved.primaryImage,
          images: resolved.images,
          gallery: resolved.gallery,
          rating: null
        };
      });

      return {
        store: {
          id: store.id,
          name: store.name,
          description: store.description,
          logo: store.logo,
          banner: store.banner,
          isApproved: store.isApproved,
          commissionRate: store.commissionRate,
          createdAt: store.createdAt,
          ownerName: store.owner?.profile?.fullName || 'Verified Seller'
        },
        products: formattedProducts,
        totalProducts: formattedProducts.length
      };
    });

    if (!data) {
      return NextResponse.json({ error: 'Store not found.' }, { status: 404 });
    }

    const dur = Date.now() - startedAt;
    return NextResponse.json(data, {
      headers: publicCacheHeaders(30, 120, hit, dur)
    });
  } catch (err: any) {
    console.error('Store Public API Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
