import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { resolveProductImages } from '@/lib/services/productImageService';
import { getOrSetCache, publicCacheHeaders } from '@/lib/cache';

export const dynamic = 'force-dynamic';

export async function GET() {
  const startedAt = Date.now();
  try {
    const { data: payload, hit } = await getOrSetCache('homepage:v1', 30_000, async () => {
      // Run ALL 4 independent queries in parallel (eliminates sequential banner RTT)
      const [bannerSetting, categories, products, stores] = await Promise.all([
        prisma.platformSetting.findUnique({
          where: { key: 'HOMEPAGE_BANNERS' },
          select: { value: true }
        }),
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

      let banners: any[] = [];
      if (bannerSetting) {
        try {
          const parsed = JSON.parse(bannerSetting.value);
          if (Array.isArray(parsed)) {
            banners = parsed
              .filter((b: any) => b && b.status !== 'INACTIVE' && (b.desktopImage || b.image))
              .sort((a: any, b: any) => (Number(a.sortOrder) || 99) - (Number(b.sortOrder) || 99))
              .map((b: any) => ({
                id: b.id,
                title: b.title || '',
                desc: b.desc || '',
                badge: b.badge || '',
                image: b.desktopImage || b.image || '',
                desktopImage: b.desktopImage || b.image || '',
                mobileImage: b.mobileImage || b.desktopImage || b.image || '',
                ctaText: b.ctaText || b.linkText || 'Explore',
                linkText: b.ctaText || b.linkText || 'Explore',
                targetUrl: b.targetUrl || '/product',
                cat: b.cat || '',
                placement: b.placement === 'secondary' ? 'secondary' : 'hero',
                sortOrder: Number(b.sortOrder) || 99
              }));
          }
        } catch (_) {}
      }

      const formattedProducts = products.map((p) => {
        const totalStock = p.variants.reduce((total, v) => {
          return total + (v.inventory?.reduce((sum, inv) => sum + inv.quantity, 0) || 0);
        }, 0);

        const mainVariant = p.variants[0];
        const sku = mainVariant ? mainVariant.sku : 'SKU-NONE';
        const resolved = resolveProductImages(p);

        return {
          id: p.id,
          name: p.name,
          price: p.basePrice,
          category: p.category?.name || 'General',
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

      return {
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
    });

    const dur = Date.now() - startedAt;
    return NextResponse.json(payload, {
      headers: publicCacheHeaders(30, 120, hit, dur)
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
