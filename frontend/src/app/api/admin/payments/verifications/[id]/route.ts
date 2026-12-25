import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminPermission, logAdminAction } from '@/lib/auth';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission(request, 'manage:payments', ['ADMIN', 'FINANCE_ADMIN']);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status || 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const action = String(body.action || '').toUpperCase().trim();
    const internalNotes = body.internalNotes ? String(body.internalNotes).trim() : null;
    const rejectionReason = body.rejectionReason ? String(body.rejectionReason).trim() : null;

    if (!['APPROVE', 'REJECT', 'UNDER_VERIFICATION'].includes(action)) {
      return NextResponse.json(
        { error: 'Invalid action. Allowed: APPROVE, REJECT, UNDER_VERIFICATION.' },
        { status: 400 }
      );
    }

    if (action === 'REJECT' && !rejectionReason) {
      return NextResponse.json(
        { error: 'A rejection reason is required when rejecting a payment submission.' },
        { status: 400 }
      );
    }

    const adminDisplayName = auth.user.fullName || auth.user.email;

    const result = await prisma.$transaction(async (tx) => {
      const submission = await tx.manualPaymentSubmission.findUnique({
        where: { id },
        include: { order: true }
      });

      if (!submission) {
        throw Object.assign(new Error('Payment submission not found.'), { statusCode: 404 });
      }

      // Prevent duplicate approval
      if (submission.status === 'APPROVED') {
        throw Object.assign(
          new Error('This payment submission has already been approved and cannot be modified.'),
          { statusCode: 409 }
        );
      }

      if (action === 'APPROVE' && (!submission.transactionId || !submission.senderAccountNumber)) {
        throw Object.assign(
          new Error('Cannot approve a payment before the customer has submitted a sender number and Transaction ID.'),
          { statusCode: 400 }
        );
      }

      const newStatus =
        action === 'APPROVE'
          ? 'APPROVED'
          : action === 'REJECT'
            ? 'REJECTED'
            : 'UNDER_VERIFICATION';

      const updatedSubmission = await tx.manualPaymentSubmission.update({
        where: { id: submission.id },
        data: {
          status: newStatus,
          rejectionReason: action === 'REJECT' ? rejectionReason : null,
          internalNotes: internalNotes ?? submission.internalNotes,
          verifiedById: auth.user!.id,
          verifiedByName: adminDisplayName,
          verifiedAt: new Date()
        }
      });

      await tx.paymentVerificationLog.create({
        data: {
          submissionId: submission.id,
          previousStatus: submission.status,
          newStatus,
          verifiedById: auth.user!.id,
          verifiedByName: adminDisplayName,
          internalNotes:
            internalNotes ||
            (action === 'REJECT'
              ? `Rejected: ${rejectionReason}`
              : action === 'APPROVE'
                ? 'Approved by administrator after manual verification.'
                : 'Marked under verification.')
        }
      });

      // Synchronize Payment record strictly (NEVER auto-delivers or alters fulfillment status)
      if (action === 'APPROVE') {
        const verifiedAmount = submission.amountSent
          ? Number(submission.amountSent)
          : Number(submission.snapshotOrderAmount);

        if (submission.paymentId) {
          await tx.payment.update({
            where: { id: submission.paymentId },
            data: {
              status: 'VERIFIED',
              verifiedServerSide: true,
              verifiedAt: new Date(),
              amount: verifiedAmount,
              gatewayTransactionId: submission.transactionId || undefined
            }
          });
        } else {
          const createdPay = await tx.payment.create({
            data: {
              idempotencyKey: `VERIFIED-MANUAL-${submission.id}`,
              orderId: submission.orderId,
              userId: submission.userId,
              method: submission.snapshotProvider.toUpperCase(),
              provider: submission.snapshotMethodName,
              gatewayTransactionId: submission.transactionId || `MANUAL-${submission.id.slice(0, 8)}`,
              amount: verifiedAmount,
              currency: 'BDT',
              status: 'VERIFIED',
              verifiedServerSide: true,
              verifiedAt: new Date()
            }
          });

          await tx.manualPaymentSubmission.update({
            where: { id: submission.id },
            data: { paymentId: createdPay.id }
          });
        }
      } else if (action === 'REJECT' && submission.paymentId) {
        await tx.payment.update({
          where: { id: submission.paymentId },
          data: {
            status: 'FAILED',
            verifiedServerSide: false
          }
        });
      }

      return updatedSubmission;
    });

    await logAdminAction(
      auth.user.id,
      `MANUAL_PAYMENT_${action}: Submission=${result.id}, Order=${result.orderId}, Txn=${result.transactionId || 'N/A'}`
    );

    return NextResponse.json({
      success: true,
      message: `Payment submission marked as ${result.status}.`,
      submission: {
        ...result,
        snapshotOrderAmount: Number(result.snapshotOrderAmount),
        amountSent: result.amountSent ? Number(result.amountSent) : null
      }
    });
  } catch (err: any) {
    console.error('Admin Payment Verification PATCH Error:', err);
    return NextResponse.json(
      { error: err.message || 'Internal Server Error' },
      { status: err.statusCode || 500 }
    );
  }
}
