import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';
import { resolveProductImages } from '@/lib/services/productImageService';

export async function GET(req: Request) {
  const user = await getAuthUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const wishlistItems = await prisma.wishlist.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' }
    });

    const productIds = wishlistItems.map((w) => w.productId);
    const products =
      productIds.length > 0
        ? await prisma.product.findMany({
            where: { id: { in: productIds } },
            include: {
              category: true,
              store: true,
              images: { orderBy: { sortOrder: 'asc' } },
              variants: {
                include: { inventory: true }
              }
            }
          })
        : [];

    const formatted = products.map((p) => {
      const totalStock = p.variants.reduce(
        (t, v) => t + v.inventory.reduce((s, inv) => s + inv.quantity, 0),
        0
      );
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
        sku: p.variants[0]?.sku || 'SKU-NONE',
        stock: totalStock,
        vendor: p.store?.name || 'Verified Seller',
        description: p.description || ''
      };
    });

    return NextResponse.json(
      {
        wishlist: productIds,
        products: formatted
      },
      { status: 200 }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
