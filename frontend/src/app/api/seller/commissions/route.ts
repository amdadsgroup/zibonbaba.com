import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSeller } from '@/lib/auth';
import { calculatePercent, roundMoney } from '@/lib/services/commissionEngine';

export async function GET(request: Request) {
  try {
    const auth = await requireSeller(request);
    if (auth.error || !auth.context) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const store = auth.context.store;
    if (!store) {
      return NextResponse.json({
        success: true,
        store: null,
        summary: null,
        history: [],
        ledgerEntries: []
      });
    }

    const [orders, history, ledgerEntries] = await Promise.all([
      prisma.order.findMany({
        where: { storeId: store.id },
        select: {
          id: true,
          subTotal: true,
          tax: true,
          discount: true,
          total: true,
          status: true,
          createdAt: true
        },
        orderBy: { createdAt: 'desc' },
        take: 100
      }),
      prisma.vendorCommissionHistory.findMany({
        where: { storeId: store.id },
        orderBy: { createdAt: 'desc' },
        take: 25
      }),
      prisma.financialLedgerEntry.findMany({
        where: {
          storeId: store.id,
          ledgerCategory: {
            in: ['VENDOR_COMMISSION', 'VENDOR_EARNINGS', 'REFUND_ADJUSTMENT', 'PAYOUT_SETTLEMENT']
          }
        },
        orderBy: { createdAt: 'desc' },
        take: 50
      })
    ]);

    const deliveredOrders = orders.filter((o) => o.status === 'DELIVERED');
    const refundedOrders = orders.filter((o) => o.status === 'REFUNDED' || o.status === 'RETURNED');

    const grossSales = roundMoney(deliveredOrders.reduce((s, o) => s + (o.subTotal || o.total), 0));
    const commissionRate = Number(store.commissionRate || 10.0);
    const commissionAmount = calculatePercent(grossSales, commissionRate);
    const refundDeductions = roundMoney(refundedOrders.reduce((s, o) => s + (o.subTotal || o.total), 0));
    const netVendorEarnings = roundMoney(Math.max(0, grossSales - commissionAmount - refundDeductions));

    const pendingSettlement = roundMoney(
      ledgerEntries
        .filter((e) => e.ledgerCategory === 'VENDOR_EARNINGS' && (e.status === 'PENDING' || e.status === 'APPROVED'))
        .reduce((s, e) => s + Number(e.amount), 0)
    );

    const paidSettlement = roundMoney(
      ledgerEntries
        .filter((e) => e.ledgerCategory === 'PAYOUT_SETTLEMENT' && e.status === 'SETTLED')
        .reduce((s, e) => s + Number(e.amount), 0)
    );

    return NextResponse.json({
      success: true,
      store: {
        id: store.id,
        name: store.name,
        commissionRate
      },
      summary: {
        totalOrders: orders.length,
        deliveredOrders: deliveredOrders.length,
        grossSales,
        commissionRate,
        commissionAmount,
        refundDeductions,
        netVendorEarnings,
        pendingSettlement,
        paidSettlement
      },
      history,
      ledgerEntries
    });
  } catch (err: any) {
    console.error('Seller Commissions GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
