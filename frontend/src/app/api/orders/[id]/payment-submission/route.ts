import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';
import { ADMIN_ROLES, normalizeRole } from '@/lib/constants/roles';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const { id: orderId } = await params;
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        manualPaymentSubmissions: {
          orderBy: { createdAt: 'desc' },
          include: {
            verificationLogs: {
              orderBy: { createdAt: 'desc' },
              select: {
                id: true,
                previousStatus: true,
                newStatus: true,
                createdAt: true
              }
            }
          }
        },
        codCollection: true,
        payments: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }

    const isAdmin = ADMIN_ROLES.includes(normalizeRole(user.role));
    if (!isAdmin && order.customerId !== user.id) {
      return NextResponse.json({ error: 'Access denied to this order.' }, { status: 403 });
    }

    const latest = order.manualPaymentSubmissions[0] || null;

    return NextResponse.json({
      success: true,
      orderId: order.id,
      orderTotal: order.total,
      orderStatus: order.status,
      submission: latest
        ? {
            id: latest.id,
            snapshotMethodName: latest.snapshotMethodName,
            snapshotProvider: latest.snapshotProvider,
            snapshotAccountNumber: latest.snapshotAccountNumber,
            snapshotAccountType: latest.snapshotAccountType,
            snapshotAccountHolder: latest.snapshotAccountHolder,
            snapshotOrderAmount: Number(latest.snapshotOrderAmount),
            paymentReference: latest.paymentReference,
            senderAccountNumber: latest.senderAccountNumber,
            transactionId: latest.transactionId,
            amountSent: latest.amountSent ? Number(latest.amountSent) : null,
            status: latest.status,
            rejectionReason: latest.rejectionReason,
            submittedAt: latest.submittedAt?.toISOString() || null,
            verifiedAt: latest.verifiedAt?.toISOString() || null,
            createdAt: latest.createdAt.toISOString()
          }
        : null,
      codCollection: order.codCollection
        ? {
            amountDue: Number(order.codCollection.amountDue),
            amountCollected: Number(order.codCollection.amountCollected),
            collectionStatus: order.codCollection.collectionStatus,
            collectedAt: order.codCollection.collectedAt?.toISOString() || null
          }
        : null
    });
  } catch (err: any) {
    console.error('Order Payment Submission GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const { id: orderId } = await params;
    const body = await request.json();

    const senderAccountNumber = String(body.senderAccountNumber || '').trim();
    const transactionId = String(body.transactionId || '').trim();
    const amountSent = Number(body.amountSent);
    const paymentMethodConfigId = body.paymentMethodConfigId ? String(body.paymentMethodConfigId).trim() : null;

    if (!senderAccountNumber || senderAccountNumber.length < 6) {
      return NextResponse.json(
        { error: 'A valid sender account / phone number is required.' },
        { status: 400 }
      );
    }

    if (!transactionId || transactionId.length < 4) {
      return NextResponse.json(
        { error: 'A valid Transaction ID (TrxID) is required.' },
        { status: 400 }
      );
    }

    if (!Number.isFinite(amountSent) || amountSent <= 0) {
      return NextResponse.json(
        { error: 'Amount sent must be a positive number.' },
        { status: 400 }
      );
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        manualPaymentSubmissions: { orderBy: { createdAt: 'desc' } },
        payments: { orderBy: { createdAt: 'desc' } }
      }
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }

    const isAdmin = ADMIN_ROLES.includes(normalizeRole(user.role));
    if (!isAdmin && order.customerId !== user.id) {
      return NextResponse.json({ error: 'You are not authorized to submit payment for this order.' }, { status: 403 });
    }

    // Prevent duplicate Transaction ID reuse across other orders/submissions
    const duplicateTxn = await prisma.manualPaymentSubmission.findFirst({
      where: {
        transactionId: { equals: transactionId, mode: 'insensitive' },
        orderId: { not: order.id },
        status: { in: ['SUBMITTED', 'UNDER_VERIFICATION', 'APPROVED'] }
      }
    });
    if (duplicateTxn) {
      return NextResponse.json(
        { error: 'This Transaction ID has already been submitted for another order.' },
        { status: 409 }
      );
    }

    const existing = order.manualPaymentSubmissions[0];

    if (existing) {
      if (existing.status === 'APPROVED') {
        return NextResponse.json(
          { error: 'Payment for this order is already approved.' },
          { status: 409 }
        );
      }
      if (existing.status === 'SUBMITTED' || existing.status === 'UNDER_VERIFICATION') {
        return NextResponse.json(
          { error: 'A payment submission is already awaiting administrator verification.' },
          { status: 409 }
        );
      }

      // Update AWAITING_PAYMENT or REJECTED submission (preserving original receiving number snapshot)
      const updated = await prisma.$transaction(async (tx) => {
        const sub = await tx.manualPaymentSubmission.update({
          where: { id: existing.id },
          data: {
            senderAccountNumber,
            transactionId,
            amountSent,
            status: 'SUBMITTED',
            rejectionReason: null,
            submittedAt: new Date()
          }
        });

        await tx.paymentVerificationLog.create({
          data: {
            submissionId: sub.id,
            previousStatus: existing.status,
            newStatus: 'SUBMITTED',
            verifiedById: user.id,
            verifiedByName: user.email,
            internalNotes: 'Customer submitted manual payment details for verification.'
          }
        });

        return sub;
      });

      return NextResponse.json({
        success: true,
        message: 'Payment details submitted. Your payment is pending administrator verification.',
        submission: {
          ...updated,
          snapshotOrderAmount: Number(updated.snapshotOrderAmount),
          amountSent: Number(updated.amountSent)
        }
      });
    }

    // No existing submission yet — resolve payment method config for snapshot
    const methodConfig = paymentMethodConfigId
      ? await prisma.paymentMethodConfig.findUnique({ where: { id: paymentMethodConfigId } })
      : await prisma.paymentMethodConfig.findFirst({
          where: { type: 'MANUAL', isActive: true },
          orderBy: { displayOrder: 'asc' }
        });

    if (!methodConfig) {
      return NextResponse.json(
        { error: 'No active manual payment method configured.' },
        { status: 400 }
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const payment =
        order.payments[0] ||
        (await tx.payment.create({
          data: {
            idempotencyKey: `MANUAL-${order.id}-${Date.now()}`,
            orderId: order.id,
            userId: order.customerId,
            method: methodConfig.provider.toUpperCase(),
            provider: methodConfig.name,
            amount: order.total,
            currency: 'BDT',
            status: 'PENDING',
            verifiedServerSide: false
          }
        }));

      const sub = await tx.manualPaymentSubmission.create({
        data: {
          orderId: order.id,
          paymentId: payment.id,
          userId: user.id,
          paymentMethodConfigId: methodConfig.id,
          snapshotMethodName: methodConfig.name,
          snapshotProvider: methodConfig.provider,
          snapshotAccountNumber: methodConfig.accountNumber,
          snapshotAccountType: methodConfig.accountType,
          snapshotAccountHolder: methodConfig.accountHolderName,
          snapshotOrderAmount: order.total,
          paymentReference: `ZB-PAY-${order.id.slice(0, 8).toUpperCase()}`,
          senderAccountNumber,
          transactionId,
          amountSent,
          status: 'SUBMITTED',
          submittedAt: new Date()
        }
      });

      await tx.paymentVerificationLog.create({
        data: {
          submissionId: sub.id,
          previousStatus: 'AWAITING_PAYMENT',
          newStatus: 'SUBMITTED',
          verifiedById: user.id,
          verifiedByName: user.email,
          internalNotes: 'Customer submitted manual payment details.'
        }
      });

      return sub;
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Payment details submitted. Your payment is pending administrator verification.',
        submission: {
          ...created,
          snapshotOrderAmount: Number(created.snapshotOrderAmount),
          amountSent: Number(created.amountSent)
        }
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('Order Payment Submission POST Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
