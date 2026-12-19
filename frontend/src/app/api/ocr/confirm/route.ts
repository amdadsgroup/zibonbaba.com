import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireCustomer } from '@/lib/auth';

export async function POST(request: Request) {
  const auth = await requireCustomer(request);
  if (auth.error || !auth.user) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const { ocrRecordId, fullName, dateOfBirth, address, confirmed } = body;

    if (!ocrRecordId || confirmed !== true) {
      return NextResponse.json(
        { error: 'ocrRecordId and explicit confirmed=true are required.' },
        { status: 400 }
      );
    }

    const record = await prisma.ocrExtractionRecord.findUnique({
      where: { id: ocrRecordId },
      include: { identityDocument: true }
    });

    if (!record || record.userId !== auth.user.id) {
      return NextResponse.json({ error: 'OCR record not found or unauthorized.' }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.ocrExtractionRecord.update({
        where: { id: ocrRecordId },
        data: {
          extractedFullName: fullName ? String(fullName).trim() : record.extractedFullName,
          extractedDob: dateOfBirth ? String(dateOfBirth).trim() : record.extractedDob,
          extractedAddress: address ? String(address).trim() : record.extractedAddress,
          userReviewed: true,
          userConfirmed: true,
          confirmedAt: new Date()
        }
      });

      await tx.identityDocument.update({
        where: { id: record.identityDocumentId },
        data: {
          verificationStatus: 'PENDING_REVIEW'
        }
      });
    });

    return NextResponse.json({
      success: true,
      verificationStatus: 'PENDING_REVIEW',
      message:
        'Details confirmed and queued for manual review. Note: OCR extraction is not official government NID verification.'
    });
  } catch (err: any) {
    console.error('OCR Confirm Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
