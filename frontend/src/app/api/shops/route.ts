import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = (searchParams.get('query') || '').trim();

    const stores = await prisma.store.findMany({
      where: {
        isApproved: true,
        ...(query
          ? {
              OR: [
                { name: { contains: query, mode: 'insensitive' } },
                { description: { contains: query, mode: 'insensitive' } }
              ]
            }
          : {})
      },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        logo: true,
        banner: true,
        description: true,
        isApproved: true,
        createdAt: true,
        _count: {
          select: {
            products: { where: { status: 'PUBLISHED' } }
          }
        }
      }
    });

    const shops = stores.map((s) => ({
      id: s.id,
      name: s.name,
      logo: s.logo,
      banner: s.banner,
      description: s.description || 'Verified Zibonbaba multi-vendor storefront',
      verified: s.isApproved,
      productCount: s._count.products
    }));

    return NextResponse.json(
      { shops, total: shops.length },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
