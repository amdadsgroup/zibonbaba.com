import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireReseller } from '@/lib/auth';
import { roundMoney } from '@/lib/services/commissionEngine';

export async function GET(request: Request) {
  try {
    const { context, error, status } = await requireReseller(request);
    if (error || !context) {
      return NextResponse.json({ error: error || 'Unauthorized' }, { status: status || 401 });
    }

    const userId = context.user.id;

    const [user, attributions, ledgerEntries, sharedProducts] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, referralCode: true, status: true }
      }),
      prisma.referralAttribution.findMany({
        where: { referrerUserId: userId },
        orderBy: { createdAt: 'desc' },
        take: 100
      }),
      prisma.financialLedgerEntry.findMany({
        where: {
          beneficiaryUserId: userId,
          ledgerCategory: { in: ['RESELLER_EARNINGS', 'PAYOUT_SETTLEMENT', 'REFUND_ADJUSTMENT'] }
        },
        orderBy: { createdAt: 'desc' },
        take: 100
      }),
      prisma.resellerProduct.findMany({
        where: { resellerId: userId, isActive: true },
        include: {
          product: {
            select: { id: true, name: true, basePrice: true, status: true }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: 50
      })
    ]);

    const pendingCommission = roundMoney(
      ledgerEntries
        .filter((e) => e.ledgerCategory === 'RESELLER_EARNINGS' && e.status === 'PENDING')
        .reduce((s, e) => s + Number(e.amount), 0)
    );
    const approvedCommission = roundMoney(
      ledgerEntries
        .filter((e) => e.ledgerCategory === 'RESELLER_EARNINGS' && (e.status === 'APPROVED' || e.status === 'SETTLED'))
        .reduce((s, e) => s + Number(e.amount), 0)
    );
    const reversedCommission = roundMoney(
      ledgerEntries
        .filter((e) => e.ledgerCategory === 'REFUND_ADJUSTMENT' || e.status === 'REVERSED')
        .reduce((s, e) => s + Number(e.amount), 0)
    );

    return NextResponse.json({
      success: true,
      referralCode: user?.referralCode || null,
      summary: {
        referredCustomers: attributions.length,
        sharedProductsCount: sharedProducts.length,
        pendingCommission,
        approvedCommission,
        reversedCommission
      },
      // Privacy-protected referral attributions (no raw customer PII exposed)
      attributions: attributions.map((a) => ({
        id: a.id,
        orderId: a.orderId,
        customerRef: a.referredUserId
          ? `Referred User #${a.referredUserId.slice(-6).toUpperCase()}`
          : `Order #${a.orderId.slice(-6).toUpperCase()}`,
        referralCodeUsed: a.referralCode,
        source: a.source || 'RESELLER_LINK',
        createdAt: a.createdAt
      })),
      sharedProducts: sharedProducts.map((sp) => ({
        id: sp.id,
        productId: sp.productId,
        name: sp.product?.name || 'Product',
        basePrice: sp.product?.basePrice || 0,
        resellerPrice: sp.resellerPrice,
        status: sp.product?.status || 'PUBLISHED'
      })),
      commissionLedger: ledgerEntries.map((e) => ({
        id: e.id,
        transactionId: e.transactionId,
        orderId: e.orderId,
        category: e.ledgerCategory,
        entryType: e.entryType,
        amount: Number(e.amount),
        status: e.status,
        createdAt: e.createdAt
      }))
    });
  } catch (err: any) {
    console.error('Reseller Referrals GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
