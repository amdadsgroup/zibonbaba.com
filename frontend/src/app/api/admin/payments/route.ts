import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminPermission, logAdminAction } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'view:payments', [
      'ADMIN',
      'FINANCE_ADMIN',
      'ACCOUNTANT'
    ]);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const method = searchParams.get('method');
    const limit = Math.min(200, parseInt(searchParams.get('limit') || '100', 10));

    const where: any = {};
    if (status && status !== 'ALL') where.status = status.toUpperCase();
    if (method && method !== 'ALL') where.method = method.toUpperCase();

    const [payments, withdrawals] = await Promise.all([
      prisma.payment.findMany({
        where,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          order: {
            select: {
              id: true,
              status: true,
              customer: {
                select: { email: true, profile: { select: { fullName: true } } }
              },
              store: { select: { name: true } }
            }
          },
          refunds: true
        }
      }),
      prisma.withdrawalRequest.findMany({
        take: 100,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: { email: true, role: true, profile: { select: { fullName: true } } }
          }
        }
      })
    ]);

    const formattedPayments = payments.map((p) => ({
      id: p.id,
      transactionId: p.gatewayTransactionId || p.idempotencyKey,
      orderId: p.orderId,
      customerName: p.order?.customer?.profile?.fullName || p.order?.customer?.email || 'Guest',
      vendorName: p.order?.store?.name || 'Zibonbaba',
      amount: Number(p.amount),
      currency: p.currency,
      method: p.method,
      provider: p.provider,
      verifiedServerSide: p.verifiedServerSide,
      status: p.status === 'VERIFIED' ? 'PAID' : (p.status as any),
      rawStatus: p.status,
      refundsCount: p.refunds.length,
      date: p.createdAt.toISOString()
    }));

    const formattedWithdrawals = withdrawals.map((w) => ({
      id: w.id,
      userId: w.userId,
      userName: w.user?.profile?.fullName || w.user?.email || 'User',
      userEmail: w.user?.email || '',
      role: w.role,
      amount: w.amount,
      paymentMethod: w.paymentMethod,
      accountNumber: w.accountNumber,
      status: w.status,
      transactionRef: w.transactionRef,
      adminNote: w.adminNote,
      createdAt: w.createdAt.toISOString(),
      processedAt: w.processedAt?.toISOString() || null
    }));

    return NextResponse.json({
      success: true,
      payments: formattedPayments,
      withdrawals: formattedWithdrawals
    });
  } catch (err: any) {
    console.error('Admin Payments GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'manage:payments', ['ADMIN', 'FINANCE_ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { paymentId, status } = body;
    if (!paymentId || !status) {
      return NextResponse.json({ error: 'paymentId and status are required.' }, { status: 400 });
    }

    const normalized = String(status).toUpperCase();
    const allowed = ['PENDING', 'VERIFIED', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED'];
    if (!allowed.includes(normalized)) {
      return NextResponse.json({ error: `Invalid status. Allowed: ${allowed.join(', ')}` }, { status: 400 });
    }

    const updated = await prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: normalized,
        ...(normalized === 'VERIFIED' ? { verifiedServerSide: true, verifiedAt: new Date() } : {})
      }
    });

    await logAdminAction(
      auth.user?.id || null,
      `PAYMENT_STATUS_UPDATED: Payment=${paymentId} -> ${normalized}`
    );

    return NextResponse.json({ success: true, payment: updated });
  } catch (err: any) {
    console.error('Admin Payments PATCH Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
