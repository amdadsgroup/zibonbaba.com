import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // Load admin-configured homepage banners from PlatformSetting (empty when none configured)
    let banners: any[] = [];
    const bannerSetting = await prisma.platformSetting.findUnique({
      where: { key: 'HOMEPAGE_BANNERS' }
    });
    if (bannerSetting) {
      try {
        const parsed = JSON.parse(bannerSetting.value);
        if (Array.isArray(parsed)) {
          banners = parsed.filter((b: any) => b.status !== 'INACTIVE');
        }
      } catch (_) {}
    }

    // Parallelize category, product, and approved store queries
    const [categories, products, stores] = await Promise.all([
      prisma.category.findMany({
        select: { name: true },
        orderBy: { name: 'asc' }
      }),
      prisma.product.findMany({
        where: {
          status: 'PUBLISHED',
          store: { isApproved: true }
        },
        orderBy: { createdAt: 'desc' },
        take: 36,
        select: {
          id: true,
          name: true,
          basePrice: true,
          description: true,
          category: { select: { name: true } },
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
      }),
      prisma.store.findMany({
        where: { isApproved: true },
        take: 8,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          logo: true,
          description: true,
          _count: { select: { products: true } }
        }
      })
    ]);

    const formattedProducts = products.map((p) => {
      const totalStock = p.variants.reduce((total, v) => {
        return total + (v.inventory?.reduce((sum, inv) => sum + inv.quantity, 0) || 0);
      }, 0);

      const mainVariant = p.variants[0];
      const sku = mainVariant ? mainVariant.sku : 'SKU-NONE';
      let customImage: string | null = null;
      try {
        if (mainVariant?.attributes) {
          const parsed =
            typeof mainVariant.attributes === 'string'
              ? JSON.parse(mainVariant.attributes)
              : mainVariant.attributes;
          if (parsed?.image) customImage = parsed.image;
          else if (Array.isArray(parsed?.images) && parsed.images[0]) customImage = parsed.images[0];
        }
      } catch (_) {}

      const img = customImage || '';

      return {
        id: p.id,
        name: p.name,
        price: p.basePrice,
        category: p.category?.name || 'General',
        rating: null,
        image: img,
        sku,
        stock: totalStock,
        vendor: p.store?.name || 'Verified Seller',
        description: p.description || ''
      };
    });

    const payload = {
      banners,
      categories: ['All', ...categories.map((c) => c.name)],
      products: formattedProducts,
      flashSales: [],
      featuredStores: stores.map((s) => ({
        id: s.id,
        name: s.name,
        logo: s.logo || null,
        description: s.description || 'Verified Zibonbaba multi-vendor merchant',
        productCount: s._count?.products || 0
      }))
    };

    return NextResponse.json(payload, {
      headers: {
        'Cache-Control': 'no-store, max-age=0'
      }
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
