import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ensureDefaultCodMethod, formatPaymentMethod } from '@/lib/services/paymentConfigService';

export async function GET() {
  try {
    await ensureDefaultCodMethod();

    const methods = await prisma.paymentMethodConfig.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }]
    });

    return NextResponse.json(
      {
        success: true,
        methods: methods.map(formatPaymentMethod)
      },
      {
        headers: { 'Cache-Control': 'no-store' }
      }
    );
  } catch (err: any) {
    console.error('Public Payment Methods GET Error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to load active payment methods.' },
      { status: 500 }
    );
  }
}
