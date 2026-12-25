import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getOrSetCache, publicCacheHeaders } from '@/lib/cache';

export const dynamic = 'force-dynamic';

/**
 * Returns verified brand storefronts from approved stores in the database.
 */
export async function GET() {
  const startedAt = Date.now();
  try {
    const { data, hit } = await getOrSetCache('brands:all', 60_000, async () => {
      const stores = await prisma.store.findMany({
        where: { isApproved: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          logo: true,
          description: true,
          _count: {
            select: {
              products: { where: { status: 'PUBLISHED' } }
            }
          }
        }
      });

      const brands = stores.map((s) => ({
        id: s.id,
        slug: s.id,
        name: s.name,
        logo: s.logo,
        description: s.description || 'Official verified seller brand on Zibonbaba.com',
        productCount: s._count.products
      }));

      return { brands, total: brands.length };
    });

    const dur = Date.now() - startedAt;
    return NextResponse.json(data, {
      headers: publicCacheHeaders(60, 240, hit, dur)
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
