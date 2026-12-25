import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const code = String(body.code || '').trim().toUpperCase();

    if (!code) {
      return NextResponse.json({ error: 'Please enter a coupon code.' }, { status: 400 });
    }

    const coupon = await prisma.coupon.findUnique({ where: { code } });
    if (!coupon || !coupon.active) {
      return NextResponse.json({ error: 'Invalid or inactive coupon code.' }, { status: 404 });
    }

    if (coupon.expiry) {
      const exp = new Date(coupon.expiry);
      if (!Number.isNaN(exp.getTime()) && exp < new Date()) {
        return NextResponse.json({ error: 'This coupon code has expired.' }, { status: 400 });
      }
    }

    return NextResponse.json({
      success: true,
      coupon: {
        id: coupon.id,
        code: coupon.code,
        discountPercent: coupon.discount,
        expiry: coupon.expiry
      }
    });
  } catch (err: any) {
    console.error('Coupon Validate Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
