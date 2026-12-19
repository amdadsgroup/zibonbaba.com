import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole, logAdminAction } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const auth = await requireAdminRole(request, ['SUPER_ADMIN', 'ADMIN']);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const documents = await prisma.identityDocument.findMany({
      select: {
        id: true,
        userId: true,
        documentType: true,
        maskedNumber: true,
        consentGiven: true,
        consentTimestamp: true,
        verificationStatus: true,
        reviewNote: true,
        reviewedAt: true,
        retentionExpiresAt: true,
        createdAt: true,
        user: {
          select: {
            email: true,
            profile: { select: { fullName: true } }
          }
        },
        ocrRecords: {
          select: {
            id: true,
            extractedFullName: true,
            extractedDob: true,
            extractedAddress: true,
            maskedIdNumber: true,
            confidenceScore: true,
            userReviewed: true,
            userConfirmed: true,
            confirmedAt: true
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: 100
    });

    // Strict audit logging for every privileged view of identity metadata
    if (documents.length > 0) {
      await prisma.identityAccessLog.createMany({
        data: documents.slice(0, 20).map((d) => ({
          identityDocumentId: d.id,
          accessorId: auth.user!.id,
          action: 'VIEW_MASKED',
          reason: 'Admin identity review queue listing'
        }))
      });
    }

    return NextResponse.json({ success: true, documents });
  } catch (err: any) {
    console.error('Admin Identity GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdminRole(request, ['SUPER_ADMIN', 'ADMIN']);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { id, decision, reviewNote } = body;

    if (!id || !['MANUAL_VERIFIED', 'REJECTED'].includes(decision)) {
      return NextResponse.json(
        { error: 'id and decision (MANUAL_VERIFIED or REJECTED) are required.' },
        { status: 400 }
      );
    }

    const updated = await prisma.identityDocument.update({
      where: { id },
      data: {
        verificationStatus: decision,
        reviewedById: auth.user.id,
        reviewedAt: new Date(),
        reviewNote: reviewNote ? String(reviewNote).trim() : null
      },
      select: {
        id: true,
        userId: true,
        verificationStatus: true,
        reviewedAt: true,
        reviewNote: true
      }
    });

    await prisma.identityAccessLog.create({
      data: {
        identityDocumentId: id,
        accessorId: auth.user.id,
        action: decision === 'MANUAL_VERIFIED' ? 'REVIEW_APPROVE' : 'REVIEW_REJECT',
        reason: reviewNote || `Admin marked as ${decision}`
      }
    });

    await logAdminAction(auth.user.id, `Reviewed identity document ${id} -> ${decision}`);

    return NextResponse.json({ success: true, document: updated });
  } catch (err: any) {
    console.error('Admin Identity PATCH Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
