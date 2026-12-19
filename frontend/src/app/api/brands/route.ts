import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/**
 * Returns verified brand storefronts from approved stores in the database.
 */
export async function GET() {
  try {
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

    return NextResponse.json(
      { brands, total: brands.length },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
