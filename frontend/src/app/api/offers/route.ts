import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const now = new Date();
    const allCoupons = await prisma.coupon.findMany({
      where: { active: true },
      orderBy: { createdAt: 'desc' }
    });

    // Keep only non-expired genuine coupons
    const activeCoupons = allCoupons.filter((c) => {
      if (!c.expiry) return true;
      const exp = new Date(c.expiry);
      return !Number.isNaN(exp.getTime()) && exp >= now;
    });

    return NextResponse.json(
      {
        coupons: activeCoupons.map((c) => ({
          id: c.id,
          code: c.code,
          discount: c.discount,
          expiry: c.expiry
        })),
        promotionalProducts: []
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
