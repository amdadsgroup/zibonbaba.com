import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminPermission } from '@/lib/auth';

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
    const search = searchParams.get('search')?.trim();
    const provider = searchParams.get('provider')?.trim();
    const status = searchParams.get('status')?.trim();

    const where: any = {};
    if (provider && provider !== 'ALL') {
      where.snapshotProvider = { equals: provider, mode: 'insensitive' };
    }
    if (status && status !== 'ALL') {
      where.status = status.toUpperCase();
    }
    if (search) {
      where.OR = [
        { orderId: { contains: search, mode: 'insensitive' } },
        { transactionId: { contains: search, mode: 'insensitive' } },
        { senderAccountNumber: { contains: search, mode: 'insensitive' } },
        { paymentReference: { contains: search, mode: 'insensitive' } }
      ];
    }

    const submissions = await prisma.manualPaymentSubmission.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 150,
      include: {
        order: {
          select: {
            id: true,
            total: true,
            status: true,
            createdAt: true,
            customer: {
              select: {
                email: true,
                phone: true,
                profile: { select: { fullName: true } }
              }
            },
            store: { select: { name: true } }
          }
        },
        verificationLogs: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    const formatted = submissions.map((s) => ({
      id: s.id,
      orderId: s.orderId,
      orderShortCode: `#${s.orderId.slice(0, 8).toUpperCase()}`,
      orderStatus: s.order?.status || 'PENDING',
      orderTotal: s.order?.total ?? Number(s.snapshotOrderAmount),
      customerName:
        s.order?.customer?.profile?.fullName || s.order?.customer?.email || 'Guest Customer',
      customerEmail: s.order?.customer?.email || 'N/A',
      customerPhone: s.order?.customer?.phone || 'N/A',
      storeName: s.order?.store?.name || 'Zibonbaba',
      snapshotMethodName: s.snapshotMethodName,
      snapshotProvider: s.snapshotProvider,
      snapshotAccountNumber: s.snapshotAccountNumber,
      snapshotAccountType: s.snapshotAccountType,
      snapshotAccountHolder: s.snapshotAccountHolder,
      snapshotOrderAmount: Number(s.snapshotOrderAmount),
      paymentReference: s.paymentReference,
      senderAccountNumber: s.senderAccountNumber,
      transactionId: s.transactionId,
      amountSent: s.amountSent ? Number(s.amountSent) : null,
      status: s.status,
      rejectionReason: s.rejectionReason,
      internalNotes: s.internalNotes,
      verifiedById: s.verifiedById,
      verifiedByName: s.verifiedByName,
      verifiedAt: s.verifiedAt?.toISOString() || null,
      submittedAt: s.submittedAt?.toISOString() || null,
      createdAt: s.createdAt.toISOString(),
      verificationLogs: s.verificationLogs.map((l) => ({
        id: l.id,
        previousStatus: l.previousStatus,
        newStatus: l.newStatus,
        verifiedById: l.verifiedById,
        verifiedByName: l.verifiedByName,
        internalNotes: l.internalNotes,
        createdAt: l.createdAt.toISOString()
      }))
    }));

    return NextResponse.json({
      success: true,
      submissions: formatted
    });
  } catch (err: any) {
    console.error('Admin Payment Verifications GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
