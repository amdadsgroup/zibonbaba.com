import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getOrSetCache, publicCacheHeaders } from '@/lib/cache';

export const dynamic = 'force-dynamic';

export async function GET() {
  const startedAt = Date.now();
  try {
    const { data, hit } = await getOrSetCache('offers:all', 45_000, async () => {
      const now = new Date();
      const allCoupons = await prisma.coupon.findMany({
        where: { active: true },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          code: true,
          discount: true,
          expiry: true
        }
      });

      const activeCoupons = allCoupons.filter((c) => {
        if (!c.expiry) return true;
        const exp = new Date(c.expiry);
        return !Number.isNaN(exp.getTime()) && exp >= now;
      });

      return {
        coupons: activeCoupons,
        promotionalProducts: []
      };
    });

    const dur = Date.now() - startedAt;
    return NextResponse.json(data, {
      headers: publicCacheHeaders(45, 180, hit, dur)
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
